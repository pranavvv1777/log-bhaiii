/**
 * Tests for Express middleware
 * Run with: npm test
 */

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const express = require('express');
const { createMiddleware } = require('../src/middleware');
const { statistics } = require('../src/statistics');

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
        res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
      });
      req.on('error', reject);
      if (options.body) req.write(options.body);
      req.end();
    });
  }

  function createTestApp(middlewareOptions = {}) {
    const app = express();
    app.use(createMiddleware({ color: false, funny: false, timestamp: false, ...middlewareOptions }));
    return app;
  }

  async function startServer(app) {
    return new Promise((resolve) => {
      server = app.listen(0, () => {
        port = server.address().port;
        resolve();
      });
    });
  }

  beforeEach(() => {
    capturedLogs = [];
    statistics.reset();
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

  describe('Basic Logging', () => {
    beforeEach(async () => {
      const app = createTestApp();
      app.get('/users', (req, res) => res.json({ name: 'Test' }));
      app.post('/users', (req, res) => res.status(201).json({ created: true }));
      app.get('/not-found', (req, res) => res.status(404).send('Not found'));
      app.get('/error', (req, res) => res.status(500).send('Server error'));
      await startServer(app);
    });

    it('should log GET 200 requests', async () => {
      await makeRequest('/users');
      assert.ok(capturedLogs.some((log) => log.includes('GET') && log.includes('200') && log.includes('/users')));
    });

    it('should log POST 201 requests', async () => {
      await makeRequest('/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      assert.ok(capturedLogs.some((log) => log.includes('POST') && log.includes('201')));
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
  });

  describe('Custom Logger', () => {
    it('should use custom logger function', async () => {
      const customLogs = [];
      const app = createTestApp({ logger: (msg) => customLogs.push(msg) });
      app.get('/custom', (req, res) => res.send('ok'));
      await startServer(app);
      await makeRequest('/custom');
      assert.strictEqual(customLogs.length, 1);
      assert.ok(customLogs[0].includes('200'));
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
      const log = capturedLogs.find((l) => l.includes('Oye bhai'));
      assert.ok(log, 'Slow request warning should be logged');
    });

    it('should not warn for fast requests', async () => {
      await makeRequest('/fast');
      const log = capturedLogs.find((l) => l.includes('Oye bhai'));
      assert.ok(!log, 'Fast request should not trigger warning');
    });
  });

  describe('Statistics Tracking', () => {
    beforeEach(async () => {
      const app = createTestApp();
      app.get('/ok', (req, res) => res.send('ok'));
      app.get('/err', (req, res) => res.status(500).send('err'));
      await startServer(app);
    });

    it('should track statistics correctly', async () => {
      await makeRequest('/ok');
      await makeRequest('/ok');
      await makeRequest('/err');

      const stats = statistics.getStats();
      assert.strictEqual(stats.totalRequests, 3);
      assert.strictEqual(stats.successfulResponses, 2);
      assert.strictEqual(stats.serverErrors, 1);
      assert.ok(stats.averageResponseTime >= 0);
    });

    it('should provide formatted summary', async () => {
      await makeRequest('/ok');
      const summary = statistics.getSummary({ funny: false });
      assert.ok(summary.includes('LOG-BHAI REQUEST SUMMARY'));
      assert.ok(summary.includes('Total Requests: 1'));
    });
  });
});