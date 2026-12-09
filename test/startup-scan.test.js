/**
 * Integration tests for startup scan feature
 */

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const express = require('express');
const { createMiddleware } = require('../src/middleware');

describe('Startup Scan Integration', () => {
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

  describe('registerCheck and runStartupChecks', () => {
    it('should register and run health checks', async () => {
      const mw = createMiddleware({ color: false, funny: false, timestamp: false });
      const app = express();
      app.use(mw);
      app.get('/health', (req, res) => res.send('OK'));
      app.get('/users', (req, res) => res.json([{ name: 'Test' }]));
      app.get('/error', (req, res) => res.status(500).send('Error'));

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      // Register checks
      mw.registerCheck({ endpoint: '/health', expectedStatus: 200 });
      mw.registerCheck({ endpoint: '/users', expectedStatus: 200 });
      mw.registerCheck({ endpoint: '/error', expectedStatus: 200 }); // Will fail

      // Run checks
      const results = await mw.runStartupChecks(baseUrl);

      assert.strictEqual(results.length, 3);
      assert.strictEqual(results[0].passed, true);
      assert.strictEqual(results[0].endpoint, '/health');
      assert.strictEqual(results[1].passed, true);
      assert.strictEqual(results[1].endpoint, '/users');
      assert.strictEqual(results[2].passed, false);
      assert.strictEqual(results[2].actualStatus, 500);
      assert.ok(results[2].suggestion.includes('Server error'));
    });

    it('should skip unsafe methods by default', async () => {
      const mw = createMiddleware({ color: false, funny: false, timestamp: false });
      const app = express();
      app.use(mw);
      app.post('/create', (req, res) => res.status(201).send('Created'));

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      mw.registerCheck({ method: 'POST', endpoint: '/create', expectedStatus: 201 });

      const results = await mw.runStartupChecks(baseUrl);

      assert.strictEqual(results.length, 1);
      assert.strictEqual(results[0].skipped, true);
      assert.ok(results[0].reason.includes('POST not tested by default'));
    });

    it('should allow unsafe methods with allowUnsafe: true', async () => {
      const mw = createMiddleware({ color: false, funny: false, timestamp: false });
      const app = express();
      app.use(mw);
      app.post('/create', (req, res) => res.status(201).send('Created'));

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      mw.registerCheck({ method: 'POST', endpoint: '/create', expectedStatus: 201, allowUnsafe: true });

      const results = await mw.runStartupChecks(baseUrl);

      assert.strictEqual(results.length, 1);
      assert.strictEqual(results[0].skipped, undefined);
      assert.strictEqual(results[0].passed, true);
      assert.strictEqual(results[0].actualStatus, 201);
    });

    it('should validate check configuration', () => {
      const mw = createMiddleware();

      assert.throws(() => mw.registerCheck({}), /endpoint/);
      assert.throws(() => mw.registerCheck({ endpoint: 'no-slash' }), /start with/);
      assert.throws(() => mw.registerCheck({ endpoint: '/test', method: 'INVALID' }), /Unsupported method/);
      // POST is now allowed at registration, but will be skipped at run time
    });

    it('should validate config health checks at runStartupChecks', async () => {
      const mw = createMiddleware({
        color: false,
        funny: false,
        healthChecks: [{ endpoint: 'no-slash' }], // Invalid - missing leading /
      });
      const app = express();
      app.use(mw);
      app.get('/health', (req, res) => res.send('OK'));

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      await assert.rejects(
        mw.runStartupChecks(baseUrl),
        /start with/
      );
    });

    it('should support chaining registerCheck', () => {
      const mw = createMiddleware();
      const result = mw
        .registerCheck({ endpoint: '/a' })
        .registerCheck({ endpoint: '/b' });
      assert.strictEqual(result, mw);
    });

    it('should format results correctly', async () => {
      const mw = createMiddleware({ color: false, funny: false });
      const app = express();
      app.use(mw);
      app.get('/health', (req, res) => res.send('OK'));

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      mw.registerCheck({ endpoint: '/health', expectedStatus: 200 });
      const results = await mw.runStartupChecks(baseUrl);
      const output = mw.formatStartupResults(results);

      assert.ok(output.includes('STARTUP HEALTH CHECK'));
      assert.ok(output.includes('PASS'));
      assert.ok(output.includes('/health'));
    });

    it('should log "No health checks configured" when startupScan enabled but no checks', async () => {
      const mw = createMiddleware({ startupScan: true, color: false, funny: false });
      const app = express();
      app.use(mw);
      app.get('/', (req, res) => res.send('OK'));

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      await mw.runStartupChecks(baseUrl);

      // Should log the message
      assert.ok(capturedLogs.some(l => l.includes('No health checks configured')));
    });

    it('should support config-based healthChecks', async () => {
      const mw = createMiddleware({
        color: false,
        funny: false,
        healthChecks: [
          { endpoint: '/health', expectedStatus: 200 },
          { endpoint: '/users', expectedStatus: 200 },
        ],
      });
      const app = express();
      app.use(mw);
      app.get('/health', (req, res) => res.send('OK'));
      app.get('/users', (req, res) => res.json([]));

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      const results = await mw.runStartupChecks(baseUrl);

      assert.strictEqual(results.length, 2);
      assert.ok(results.every(r => r.passed));
    });

    it('should combine registered checks with config checks', async () => {
      const mw = createMiddleware({
        color: false,
        funny: false,
        healthChecks: [{ endpoint: '/config', expectedStatus: 200 }],
      });
      const app = express();
      app.use(mw);
      app.get('/config', (req, res) => res.send('OK'));
      app.get('/registered', (req, res) => res.send('OK'));

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      mw.registerCheck({ endpoint: '/registered', expectedStatus: 200 });
      const results = await mw.runStartupChecks(baseUrl);

      assert.strictEqual(results.length, 2);
    });

    it('should handle custom headers', async () => {
      const mw = createMiddleware({ color: false, funny: false });
      const app = express();
      app.use(mw);
      app.get('/auth', (req, res) => {
        if (req.headers['x-api-key'] === 'secret') {
          res.send('OK');
        } else {
          res.status(401).send('Unauthorized');
        }
      });

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      mw.registerCheck({
        endpoint: '/auth',
        expectedStatus: 200,
        headers: { 'x-api-key': 'secret' },
      });

      const results = await mw.runStartupChecks(baseUrl);

      assert.strictEqual(results[0].passed, true);
      assert.strictEqual(results[0].actualStatus, 200);
    });

    it('should handle timeout', async () => {
      const mw = createMiddleware({ color: false, funny: false });
      const app = express();
      app.use(mw);
      app.get('/slow', (req, res) => {
        setTimeout(() => res.send('Slow'), 200);
      });

      await startServer(app);
      const baseUrl = `http://localhost:${port}`;

      mw.registerCheck({ endpoint: '/slow', timeout: 50 });

      const results = await mw.runStartupChecks(baseUrl);

      assert.strictEqual(results[0].passed, false);
      assert.ok(results[0].error || results[0].suggestion.includes('timeout'));
    });

    it('should throw if baseUrl not provided', async () => {
      const mw = createMiddleware();

      await assert.rejects(
        mw.runStartupChecks(),
        /baseUrl/
      );
    });
  });
});