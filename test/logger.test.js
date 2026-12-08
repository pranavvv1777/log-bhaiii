/**
 * Tests for logger module
 */

const { describe, it } = require('node:test');
const assert = require('node:assert');
const { buildLogLine, safeLog } = require('../src/logger');

describe('Logger Module', () => {
  describe('buildLogLine', () => {
    const baseParams = {
      method: 'GET',
      url: '/api/users',
      statusCode: 200,
      responseTimeMs: 150,
      options: { color: false, funny: true, timestamp: false, slowThreshold: 500 },
    };

    it('should include method, url, status, and time', () => {
      const line = buildLogLine(baseParams);
      assert.ok(line.includes('GET'));
      assert.ok(line.includes('/api/users'));
      assert.ok(line.includes('200'));
      assert.ok(line.includes('150ms'));
    });

    it('should include funny message for 200', () => {
      const line = buildLogLine(baseParams);
      assert.ok(line.includes('Wah bhai'));
    });

    it('should include funny message for 404', () => {
      const line = buildLogLine({ ...baseParams, statusCode: 404 });
      assert.ok(line.includes('mila hi nahi'));
    });

    it('should include funny message for 500', () => {
      const line = buildLogLine({ ...baseParams, statusCode: 500 });
      assert.ok(line.includes('tabiyat kharab'));
    });

    it('should include slow warning when threshold exceeded', () => {
      const line = buildLogLine({ ...baseParams, responseTimeMs: 1000, options: { ...baseParams.options, slowThreshold: 100 } });
      assert.ok(line.includes('Oye bhai'));
      assert.ok(line.includes('optimize kar'));
    });

    it('should not include slow warning when under threshold', () => {
      const line = buildLogLine({ ...baseParams, responseTimeMs: 100, options: { ...baseParams.options, slowThreshold: 500 } });
      assert.ok(!line.includes('Oye bhai'));
    });

    it('should not include funny message when disabled', () => {
      const line = buildLogLine({ ...baseParams, options: { ...baseParams.options, funny: false } });
      assert.ok(!line.includes('Wah bhai'));
    });

    it('should handle different HTTP methods', () => {
      ['POST', 'PUT', 'PATCH', 'DELETE'].forEach((method) => {
        const line = buildLogLine({ ...baseParams, method });
        assert.ok(line.includes(method));
      });
    });
  });

  describe('safeLog', () => {
    it('should call logger function', () => {
      let called = false;
      safeLog((msg) => { called = true; assert.strictEqual(msg, 'test'); }, 'test');
      assert.ok(called);
    });

    it('should not throw when logger throws', () => {
      assert.doesNotThrow(() => {
        safeLog(() => { throw new Error('Logger failed'); }, 'test');
      });
    });
  });
});