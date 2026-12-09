
/**
 * Tests for Express middleware
 * Run with: npm test
 */

const { describe, it, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const express = require('express');
const { createMiddleware } = require('../src/middleware');
const { StatisticsTracker } = require('../src/statistics');

describe('log-bhai Middleware', () => {
  let server;
  let port;
  let capturedLogs = [];
  let originalLog;

  function makeRequest(path, options = {}) {
    return new Promise((resolve, reject) => {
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
        res.on('end', () =>
          resolve({ statusCode: res.statusCode, body: data })
        );
      });

      req.on('error', reject);

      if (options.body) req.write(options.body);

      req.end();
    });
  }

  function createTestApp(middlewareOptions = {}) {
    const app = express();

    app.use(
      createMiddleware({
        color: false,
        funny: false,
        timestamp: false,
        ...middlewareOptions,
      })
    );

    return app;
  }

  // Start a server, closing any previously running server first.
  async function startServer(app) {
    await stopServer();

    return new Promise((resolve, reject) => {
      server = app.listen(0, () => {
        port = server.address().port;
        resolve();
      });

      server.on('error', reject);
    });
  }

  // Close the currently running server.
  async function stopServer() {
    if (server) {
      const currentServer = server;
      server = null;

      await new Promise((resolve, reject) => {
        currentServer.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }
  }

  beforeEach(() => {
    capturedLogs = [];
    originalLog = console.log;
    console.log = (msg) => capturedLogs.push(msg);
  });

  afterEach(async () => {
    console.log = originalLog;
    await stopServer();
  });

  // Ensure all servers are closed after all tests.
  after(async () => {
    console.log = originalLog;
    await stopServer();
  });

  describe('Basic Logging', () => {
    beforeEach(async () => {
      const app = createTestApp();

      app.get('/users', (req, res) =>
        res.json({ name: 'Test' })
      );

      app.post('/users', (req, res) =>
        res.status(201).json({ created: true })
      );

      app.get('/not-found', (req, res) =>
        res.status(404).send('Not found')
      );

      app.get('/error', (req, res) =>
        res.status(500).send('Server error')
      );

      await startServer(app);
    });

    it('should log GET 200 requests', async () => {
      await makeRequest('/users');

      assert.ok(
        capturedLogs.some(
          (log) =>
            log.includes('GET') &&
            log.includes('200') &&
            log.includes('/users')
        )
      );
    });

    it('should log POST 201 requests', async () => {
      await makeRequest('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });

      assert.ok(
        capturedLogs.some(
          (log) => log.includes('POST') && log.includes('201')
        )
      );
    });

    it('should log 404 requests', async () => {
      await makeRequest('/not-found');

      assert.ok(capturedLogs.some((log) => log.includes('404')));
    });

    it('should log 500 requests', async () => {
      await makeRequest('/error');

      assert.ok(capturedLogs.some((log) => log.includes('500')));
    });

    it('should include response time in logs', async () => {
      await makeRequest('/users');

      const log = capturedLogs.find((l) => l.includes('200'));

      assert.ok(log.match(/\d+ms/));
    });
  });

  describe('Configuration Options', () => {
    beforeEach(async () => {
      const app = createTestApp({ funny: true });

      app.get('/test', (req, res) => res.send('ok'));

      await startServer(app);
    });

    it('should include funny messages when enabled', async () => {
      await makeRequest('/test');

      const log = capturedLogs.find((l) => l.includes('200'));

      assert.ok(log.includes('Wah bhai'));
    });

    it('should not include funny messages when disabled', async () => {
      const app = createTestApp({ funny: false });

      app.get('/test2', (req, res) => res.send('ok'));

      await startServer(app);
      await makeRequest('/test2');

      const log = capturedLogs.find((l) => l.includes('200'));

      assert.ok(!log.includes('Wah bhai'));
    });

    it('should show timestamp when enabled', async () => {
      const app = createTestApp({
        timestamp: true,
        color: false,
      });

      app.get('/ts', (req, res) => res.send('ok'));

      await startServer(app);
      await makeRequest('/ts');

      const log = capturedLogs.find((l) => l.includes('200'));

      assert.ok(
        log.match(
          /\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\]/
        )
      );
    });

    it('should not show timestamp when disabled', async () => {
      const app = createTestApp({
        timestamp: false,
        color: false,
      });

      app.get('/nots', (req, res) => res.send('ok'));

      await startServer(app);
      await makeRequest('/nots');

      const log = capturedLogs.find((l) => l.includes('200'));

      assert.ok(
        !log.match(
          /\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\]/
        )
      );
    });
  });

  describe('Custom Logger', () => {
    it('should use custom logger function', async () => {
      const customLogs = [];

      const app = createTestApp({
        logger: (msg) => customLogs.push(msg),
      });

      app.get('/custom', (req, res) => res.send('ok'));

      await startServer(app);
      await makeRequest('/custom');

      assert.strictEqual(customLogs.length, 1);
      assert.ok(customLogs[0].includes('200'));

      // Console.log should not have been called.
      assert.strictEqual(capturedLogs.length, 0);
    });
  });

  describe('Slow Request Detection', () => {
    beforeEach(async () => {
      const app = createTestApp({ slowThreshold: 10 });

      app.get('/slow', (req, res) => {
        setTimeout(() => res.send('slow'), 50);
      });

      app.get('/fast', (req, res) => res.send('fast'));

      await startServer(app);
    });

    it('should detect slow requests', async () => {
      await makeRequest('/slow');

      const log = capturedLogs.find((l) =>
        l.includes('Oye bhai')
      );

      assert.ok(log, 'Slow request warning should be logged');
    });

    it('should not warn for fast requests', async () => {
      await makeRequest('/fast');

      const log = capturedLogs.find((l) =>
        l.includes('Oye bhai')
      );

      assert.ok(!log, 'Fast request should not trigger warning');
    });
  });

  describe('Sensitive Parameter Redaction', () => {
    beforeEach(async () => {
      const app = createTestApp({
        redactParams: true,
        color: false,
        funny: false,
        timestamp: false,
      });

      app.get('/login', (req, res) => res.send('ok'));
      app.get('/api', (req, res) => res.send('ok'));

      await startServer(app);
    });

    it('should redact password from query string', async () => {
      await makeRequest('/login?password=secret123&user=john');

      const log = capturedLogs.find((l) => l.includes('200'));

      assert.ok(
        log.includes('%5BREDACTED%5D') ||
        log.includes('[REDACTED]')
      );

      assert.ok(!log.includes('secret123'));
    });

    it('should redact token from query string', async () => {
      await makeRequest('/api?token=abc123&other=value');

      const log = capturedLogs.find((l) => l.includes('200'));

      assert.ok(
        log.includes('%5BREDACTED%5D') ||
        log.includes('[REDACTED]')
      );

      assert.ok(!log.includes('abc123'));
    });

    it('should redact multiple sensitive params', async () => {
      await makeRequest(
        '/login?password=pass&token=tok&api_key=key'
      );

      const log = capturedLogs.find((l) => l.includes('200'));

      const redactedCount = (
        log.match(/%5BREDACTED%5D|\[REDACTED\]/g) || []
      ).length;

      assert.strictEqual(redactedCount, 3);
    });

    it('should not redact when disabled', async () => {
      const app = createTestApp({
        redactParams: false,
        color: false,
        funny: false,
        timestamp: false,
      });

      app.get('/login', (req, res) => res.send('ok'));

      await startServer(app);
      await makeRequest('/login?password=secret123');

      const log = capturedLogs.find((l) => l.includes('200'));

      assert.ok(log.includes('secret123'));

      assert.ok(
        !log.includes('[REDACTED]') &&
        !log.includes('%5BREDACTED%5D')
      );
    });

    it('should allow custom sensitive params', async () => {
      const app = createTestApp({
        redactParams: true,
        sensitiveParams: ['mysecret'],
        color: false,
        funny: false,
        timestamp: false,
      });

      app.get('/test', (req, res) => res.send('ok'));

      await startServer(app);
      await makeRequest(
        '/test?mysecret=hidden&password=visible'
      );

      const log = capturedLogs.find((l) => l.includes('200'));

      assert.ok(
        log.includes('%5BREDACTED%5D') ||
        log.includes('[REDACTED]')
      );

      assert.ok(log.includes('visible'));
    });
  });

  describe('Per-Instance Statistics', () => {
    it('should have separate statistics per middleware instance', async () => {
      const mw1 = createMiddleware({
        color: false,
        funny: false,
        timestamp: false,
      });

      const mw2 = createMiddleware({
        color: false,
        funny: false,
        timestamp: false,
      });

      const app1 = express();
      const app2 = express();

      app1.use(mw1);
      app2.use(mw2);

      app1.get('/a', (req, res) => res.send('a'));
      app2.get('/b', (req, res) => res.send('b'));

      await startServer(app1);
      await makeRequest('/a');

      const stats1 = mw1.statistics.getStats();

      await stopServer();

      await startServer(app2);
      await makeRequest('/b');

      const stats2 = mw2.statistics.getStats();

      assert.strictEqual(stats1.totalRequests, 1);
      assert.strictEqual(stats2.totalRequests, 1);
    });
  });

  describe('showSummary and summaryInterval', () => {
    it('should not print summary by default', async () => {
      const app = createTestApp({
        showSummary: false,
        summaryInterval: 0,
      });

      app.get('/test', (req, res) => res.send('ok'));

      await startServer(app);
      await makeRequest('/test');

      assert.strictEqual(capturedLogs.length, 1);
    });

    it('should support summaryInterval option (basic)', () => {
      const mw = createMiddleware({
        summaryInterval: 50,
        color: false,
        funny: false,
        timestamp: false,
      });

      assert.ok(mw.stopSummaryTimer);

      assert.strictEqual(
        typeof mw.stopSummaryTimer,
        'function'
      );

      mw.stopSummaryTimer();
    });
  });

  describe('Statistics Tracking', () => {
    let app;
    let mw;

    beforeEach(async () => {
      mw = createMiddleware({
        color: false,
        funny: false,
        timestamp: false,
      });

      app = express();
      app.use(mw);

      app.get('/ok', (req, res) => res.send('ok'));
      app.get('/err', (req, res) => res.status(500).send('err'));

      await startServer(app);
    });

    it('should track statistics correctly', async () => {
      await makeRequest('/ok');
      await makeRequest('/ok');
      await makeRequest('/err');

      const stats = mw.statistics.getStats();

      assert.strictEqual(stats.totalRequests, 3);
      assert.strictEqual(stats.successfulResponses, 2);
      assert.strictEqual(stats.serverErrors, 1);
      assert.ok(stats.averageResponseTime >= 0);
    });

    it('should provide formatted summary', async () => {
      await makeRequest('/ok');

      const summary = mw.statistics.getSummary({
        funny: false,
      });

      assert.ok(
        summary.includes('LOG-BHAI REQUEST SUMMARY')
      );

      assert.ok(summary.includes('Total Requests: 1'));
    });
  });

  describe('Response Interruption', () => {
    it('should handle client abort during slow response', async () => {
      const mw = createMiddleware({
        color: false,
        funny: false,
        timestamp: false,
      });

      const app = express();
      app.use(mw);

      app.get('/slow', (req, res) => {
        setTimeout(() => res.send('slow'), 500);
      });

      await startServer(app);

      const req = http.request({
        hostname: 'localhost',
        port,
        path: '/slow',
      }, () => {});

      req.on('error', () => {}); // Ignore ECONNRESET.
      req.end();

      // Abort after a short delay.
      setTimeout(() => req.destroy(), 10);

      await new Promise((resolve) => setTimeout(resolve, 100));

      const log = capturedLogs.find((l) =>
        l.includes('499')
      );

      assert.ok(log, 'Should log 499 for aborted request');
    });
  });

  describe('No Duplicate Logging', () => {
    beforeEach(async () => {
      const app = createTestApp();

      app.get('/dup', (req, res) => res.send('ok'));

      await startServer(app);
    });

    it('should log exactly once per request', async () => {
      await makeRequest('/dup');

      const logsForRequest = capturedLogs.filter((l) =>
        l.includes('/dup')
      );

      assert.strictEqual(logsForRequest.length, 1);
    });
  });
});
