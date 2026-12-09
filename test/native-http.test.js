/**
 * Tests for native HTTP integration
 */

const { describe, it, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { wrapHandler, createLoggedServer } = require('../src/native-http');
const { StatisticsTracker } = require('../src/statistics');

describe('Native HTTP Integration', () => {
  let server;
  let port;
  let capturedLogs = [];
  let originalLog;

  beforeEach(() => {
    capturedLogs = [];
    originalLog = console.log;
    console.log = (msg) => capturedLogs.push(msg);
  });

  afterEach(() => {
    console.log = originalLog;
    if (server) {
      server.close();
      server = null;
    }
  });

  after(() => {
    if (server) {
      server.close();
    }
  });

  function makeRequest(path, options = {}) {
    return new Promise((resolve) => {
      const reqOptions = {
        hostname: 'localhost',
        port,
        path,
        method: options.method || 'GET',
        headers: options.headers || {},
      };
      const req = http.request(reqOptions, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
      });
      if (options.body) req.write(options.body);
      req.end();
    });
  }

  describe('wrapHandler', () => {
    let wrappedHandler;

    beforeEach(async () => {
      const handler = wrapHandler((req, res) => {
        if (req.url === '/ok') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        } else if (req.url === '/created') {
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ created: true }));
        } else if (req.url === '/notfound') {
          res.writeHead(404);
          res.end('Not found');
        } else if (req.url === '/error') {
          res.writeHead(500);
          res.end('Server error');
        } else {
          res.writeHead(404);
          res.end('Not found');
        }
      }, { color: false, funny: true, timestamp: false });

      wrappedHandler = handler;
      server = http.createServer(handler);
      await new Promise((resolve) => {
        server.listen(0, () => {
          port = server.address().port;
          resolve();
        });
      });
    });

    afterEach(() => {
      if (wrappedHandler && wrappedHandler.stopSummaryTimer) {
        wrappedHandler.stopSummaryTimer();
      }
    });

    it('should log 200 responses', async () => {
      await makeRequest('/ok');
      assert.ok(capturedLogs.some((log) => log.includes('200') && log.includes('Wah bhai')));
    });

    it('should log 201 responses', async () => {
      await makeRequest('/created');
      assert.ok(capturedLogs.some((log) => log.includes('201') && log.includes('naya resource')));
    });

    it('should log 404 responses', async () => {
      await makeRequest('/notfound');
      assert.ok(capturedLogs.some((log) => log.includes('404') && log.includes('mila hi nahi')));
    });

    it('should log 500 responses', async () => {
      await makeRequest('/error');
      assert.ok(capturedLogs.some((log) => log.includes('500') && log.includes('tabiyat kharab')));
    });

    it('should update per-handler statistics', async () => {
      await makeRequest('/ok');
      await makeRequest('/ok');
      await makeRequest('/error');
      const stats = wrappedHandler.statistics.getStats();
      assert.strictEqual(stats.totalRequests, 3);
      assert.strictEqual(stats.successfulResponses, 2);
      assert.strictEqual(stats.serverErrors, 1);
    });

    it('should redact sensitive params by default', async () => {
      const customLogs = [];
      const handler = wrapHandler((req, res) => {
        res.writeHead(200);
        res.end('ok');
      }, { color: false, funny: false, timestamp: false, redactParams: true, logger: (msg) => customLogs.push(msg) });

      server.close();
      server = http.createServer(handler);
      await new Promise((resolve) => {
        server.listen(0, () => {
          port = server.address().port;
          resolve();
        });
      });

      await makeRequest('/test?password=secret123');
      const log = customLogs.find((l) => l.includes('200'));
      // URL is logged in encoded form: %5B = [, %5D = ]
      assert.ok(log.includes('%5BREDACTED%5D') || log.includes('[REDACTED]'));
      assert.ok(!log.includes('secret123'));

      handler.stopSummaryTimer();
    });
  });

  describe('createLoggedServer', () => {
    let serverObj;

    beforeEach(async () => {
      serverObj = createLoggedServer((req, res) => {
        if (req.url === '/native') {
          res.writeHead(200);
          res.end('Native works!');
        } else {
          res.writeHead(404);
          res.end('Not found');
        }
      }, { color: false, funny: false, timestamp: false });

      server = serverObj.server;
      await new Promise((resolve) => {
        server.listen(0, () => {
          port = server.address().port;
          resolve();
        });
      });
    });

    afterEach(() => {
      if (serverObj && serverObj.stopSummaryTimer) {
        serverObj.stopSummaryTimer();
      }
    });

    it('should create a working HTTP server with logging', async () => {
      const res = await makeRequest('/native');
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body, 'Native works!');
      assert.ok(capturedLogs.some((log) => log.includes('200')));
    });

    it('should log 404 for unknown routes', async () => {
      await makeRequest('/unknown');
      assert.ok(capturedLogs.some((log) => log.includes('404')));
    });

    it('should have per-server statistics', async () => {
      await makeRequest('/native');
      await makeRequest('/native');
      const stats = serverObj.statistics.getStats();
      assert.strictEqual(stats.totalRequests, 2);
      assert.strictEqual(stats.successfulResponses, 2);
    });
  });

  describe('Per-Instance Statistics Isolation', () => {
    it('should have separate statistics for different handlers', async () => {
      const handler1 = wrapHandler((req, res) => {
        res.writeHead(200).end('a');
      }, { color: false, funny: false, timestamp: false });

      const handler2 = wrapHandler((req, res) => {
        res.writeHead(200).end('b');
      }, { color: false, funny: false, timestamp: false });

      const s1 = http.createServer(handler1);
      const s2 = http.createServer(handler2);

      await new Promise((resolve) => s1.listen(0, () => { port = s1.address().port; resolve(); }));
      await makeRequest('/test');
      s1.close();

      await new Promise((resolve) => s2.listen(0, () => { port = s2.address().port; resolve(); }));
      await makeRequest('/test');
      s2.close();

      // Each handler should have its own stats
      assert.strictEqual(handler1.statistics.getStats().totalRequests, 1);
      assert.strictEqual(handler2.statistics.getStats().totalRequests, 1);

      handler1.stopSummaryTimer();
      handler2.stopSummaryTimer();
    });
  });
});