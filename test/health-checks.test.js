/**
 * Tests for health-checks module
 */

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const {
  executeHealthCheck,
  formatHealthCheckResults,
  validateCheck,
  getDebugSuggestion,
  DEFAULT_CHECK_OPTIONS,
} = require('../src/health-checks');

describe('Health Checks Module', () => {
  let testServer;
  let testPort;

  before(async () => {
    // Create a simple test server
    testServer = http.createServer((req, res) => {
      if (req.url === '/health') {
        res.writeHead(200);
        res.end('OK');
      } else if (req.url === '/slow') {
        setTimeout(() => {
          res.writeHead(200);
          res.end('Slow');
        }, 100);
      } else if (req.url === '/error') {
        res.writeHead(500);
        res.end('Server Error');
      } else if (req.url === '/notfound') {
        res.writeHead(404);
        res.end('Not Found');
      } else if (req.url === '/unauthorized') {
        res.writeHead(401);
        res.end('Unauthorized');
      } else if (req.url === '/forbidden') {
        res.writeHead(403);
        res.end('Forbidden');
      } else {
        res.writeHead(404);
        res.end('Not Found');
      }
    });

    await new Promise((resolve) => {
      testServer.listen(0, () => {
        testPort = testServer.address().port;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise(resolve => testServer.close(resolve));
  });

  function baseUrl() {
    return `http://localhost:${testPort}`;
  }

  describe('executeHealthCheck', () => {
    it('should pass for matching status code', async () => {
      const result = await executeHealthCheck(
        { endpoint: '/health', expectedStatus: 200 },
        baseUrl()
      );
      assert.strictEqual(result.passed, true);
      assert.strictEqual(result.actualStatus, 200);
      assert.strictEqual(result.method, 'GET');
    });

    it('should fail for non-matching status code', async () => {
      const result = await executeHealthCheck(
        { endpoint: '/health', expectedStatus: 404 },
        baseUrl()
      );
      assert.strictEqual(result.passed, false);
      assert.strictEqual(result.actualStatus, 200);
    });

    it('should detect 500 error', async () => {
      const result = await executeHealthCheck(
        { endpoint: '/error', expectedStatus: 200 },
        baseUrl()
      );
      assert.strictEqual(result.passed, false);
      assert.strictEqual(result.actualStatus, 500);
      assert.ok(result.suggestion.includes('Server error'));
    });

    it('should detect 404', async () => {
      const result = await executeHealthCheck(
        { endpoint: '/notfound', expectedStatus: 200 },
        baseUrl()
      );
      assert.strictEqual(result.passed, false);
      assert.strictEqual(result.actualStatus, 404);
      assert.ok(result.suggestion.includes('Route not found'));
    });

    it('should detect 401', async () => {
      const result = await executeHealthCheck(
        { endpoint: '/unauthorized', expectedStatus: 200 },
        baseUrl()
      );
      assert.strictEqual(result.passed, false);
      assert.ok(result.suggestion.includes('Authentication required'));
    });

    it('should detect 403', async () => {
      const result = await executeHealthCheck(
        { endpoint: '/forbidden', expectedStatus: 200 },
        baseUrl()
      );
      assert.strictEqual(result.passed, false);
      assert.ok(result.suggestion.includes('Access forbidden'));
    });

    it('should include response time', async () => {
      const result = await executeHealthCheck(
        { endpoint: '/health' },
        baseUrl()
      );
      assert.ok(typeof result.responseTimeMs === 'number');
      assert.ok(result.responseTimeMs >= 0);
    });

    it('should handle connection refused', async () => {
      const result = await executeHealthCheck(
        { endpoint: '/health' },
        'http://localhost:9999' // Not running
      );
      assert.strictEqual(result.passed, false);
      assert.strictEqual(result.actualStatus, 0);
      assert.ok(result.suggestion.includes('Connection refused'));
    });

    it('should support custom headers', async () => {
      const result = await executeHealthCheck(
        {
          endpoint: '/health',
          headers: { 'X-Custom': 'test' },
        },
        baseUrl()
      );
      assert.strictEqual(result.passed, true);
    });

    it('should handle timeout correctly', async () => {
      const result = await executeHealthCheck(
        { endpoint: '/slow', timeout: 50 },
        baseUrl()
      );
      assert.strictEqual(result.passed, false);
      // Timeout destroys the socket, causing ECONNRESET
      assert.ok(['ECONNRESET', 'Request timeout'].includes(result.error));
      // Suggestion will be a network error since socket is destroyed
      assert.ok(result.suggestion.length > 0);
    });
  });

  describe('validateCheck', () => {
    it('should accept valid GET check', () => {
      const result = validateCheck({ endpoint: '/api/users' });
      assert.strictEqual(result.valid, true);
    });

    it('should accept valid POST check with allowUnsafe', () => {
      const result = validateCheck({ endpoint: '/api/users', method: 'POST', allowUnsafe: true });
      assert.strictEqual(result.valid, true);
    });

    it('should accept POST at registration (safety check is at execution)', () => {
      // POST is allowed at registration time, but will be skipped at run time
      // unless allowUnsafe: true is set
      const result = validateCheck({ endpoint: '/api/users', method: 'POST' });
      assert.strictEqual(result.valid, true);
    });

    it('should reject missing endpoint', () => {
      const result = validateCheck({});
      assert.strictEqual(result.valid, false);
      assert.ok(result.error.includes('endpoint'));
    });

    it('should reject endpoint not starting with /', () => {
      const result = validateCheck({ endpoint: 'api/users' });
      assert.strictEqual(result.valid, false);
      assert.ok(result.error.includes('start with /'));
    });

    it('should reject invalid method', () => {
      const result = validateCheck({ endpoint: '/test', method: 'INVALID' });
      assert.strictEqual(result.valid, false);
      assert.ok(result.error.includes('Unsupported method'));
    });

    it('should reject invalid expectedStatus', () => {
      const result = validateCheck({ endpoint: '/test', expectedStatus: 999 });
      assert.strictEqual(result.valid, false);
      assert.ok(result.error.includes('status code'));
    });
  });

  describe('getDebugSuggestion', () => {
    it('should return suggestion for 500', () => {
      const s = getDebugSuggestion(500, 100);
      assert.ok(s.includes('Server error'));
    });

    it('should return suggestion for 404', () => {
      const s = getDebugSuggestion(404, 100);
      assert.ok(s.includes('Route not found'));
    });

    it('should return suggestion for 401', () => {
      const s = getDebugSuggestion(401, 100);
      assert.ok(s.includes('Authentication required'));
    });

    it('should return suggestion for slow response', () => {
      const s = getDebugSuggestion(200, 1500);
      assert.ok(s.includes('slow'));
    });

    it('should return empty for fast 200', () => {
      const s = getDebugSuggestion(200, 50);
      assert.strictEqual(s, '');
    });
  });

  describe('formatHealthCheckResults', () => {
    it('should format passed check', () => {
      const results = [{
        method: 'GET',
        endpoint: '/health',
        actualStatus: 200,
        expectedStatus: 200,
        responseTimeMs: 10,
        passed: true,
        suggestion: '',
      }];
      const output = formatHealthCheckResults(results, { color: false, funny: false });
      assert.ok(output.includes('PASS'));
      assert.ok(output.includes('GET'));
      assert.ok(output.includes('/health'));
    });

    it('should format failed check with suggestion', () => {
      const results = [{
        method: 'GET',
        endpoint: '/error',
        actualStatus: 500,
        expectedStatus: 200,
        responseTimeMs: 50,
        passed: false,
        suggestion: 'Server error - check logs!',
      }];
      const output = formatHealthCheckResults(results, { color: false, funny: true });
      assert.ok(output.includes('FAIL'));
      assert.ok(output.includes('Server error'));
    });

    it('should format skipped check', () => {
      const results = [{
        method: 'POST',
        endpoint: '/api/users',
        skipped: true,
        reason: 'POST not tested by default',
      }];
      const output = formatHealthCheckResults(results, { color: false, funny: false });
      assert.ok(output.includes('SKIP'));
      assert.ok(output.includes('POST not tested'));
    });

    it('should show summary counts', () => {
      const results = [
        { method: 'GET', endpoint: '/a', actualStatus: 200, expectedStatus: 200, responseTimeMs: 10, passed: true },
        { method: 'GET', endpoint: '/b', actualStatus: 500, expectedStatus: 200, responseTimeMs: 10, passed: false },
        { method: 'POST', endpoint: '/c', skipped: true, reason: 'skipped' },
      ];
      const output = formatHealthCheckResults(results, { color: false, funny: false });
      assert.ok(output.includes('1 checks passed'));
      assert.ok(output.includes('1 checks failed'));
      assert.ok(output.includes('1 skipped'));
    });
  });
});