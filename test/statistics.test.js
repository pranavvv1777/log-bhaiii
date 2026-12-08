/**
 * Tests for statistics module
 */

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const { StatisticsTracker, statistics } = require('../src/statistics');

describe('Statistics Tracker', () => {
  let tracker;

  beforeEach(() => {
    tracker = new StatisticsTracker();
    statistics.reset();
  });

  describe('record()', () => {
    it('should increment total requests', () => {
      tracker.record(200, 100);
      tracker.record(404, 200);
      const stats = tracker.getStats();
      assert.strictEqual(stats.totalRequests, 2);
    });

    it('should categorize 2xx as successful', () => {
      tracker.record(200, 100);
      tracker.record(201, 100);
      tracker.record(204, 100);
      const stats = tracker.getStats();
      assert.strictEqual(stats.successfulResponses, 3);
    });

    it('should categorize 3xx as redirects', () => {
      tracker.record(301, 100);
      tracker.record(302, 100);
      tracker.record(304, 100);
      const stats = tracker.getStats();
      assert.strictEqual(stats.redirectResponses, 3);
    });

    it('should categorize 4xx as client errors', () => {
      tracker.record(400, 100);
      tracker.record(401, 100);
      tracker.record(404, 100);
      tracker.record(429, 100);
      const stats = tracker.getStats();
      assert.strictEqual(stats.clientErrors, 4);
    });

    it('should categorize 5xx as server errors', () => {
      tracker.record(500, 100);
      tracker.record(502, 100);
      tracker.record(503, 100);
      const stats = tracker.getStats();
      assert.strictEqual(stats.serverErrors, 3);
    });

    it('should track response times', () => {
      tracker.record(200, 100);
      tracker.record(200, 200);
      tracker.record(200, 300);
      const stats = tracker.getStats();
      assert.strictEqual(stats.averageResponseTime, 200);
    });

    it('should count slow requests', () => {
      tracker.record(200, 100, 500);
      tracker.record(200, 600, 500);
      tracker.record(200, 1000, 500);
      const stats = tracker.getStats();
      assert.strictEqual(stats.slowRequests, 2);
    });
  });

  describe('getStats()', () => {
    it('should return zeroed stats initially', () => {
      const stats = tracker.getStats();
      assert.strictEqual(stats.totalRequests, 0);
      assert.strictEqual(stats.successfulResponses, 0);
      assert.strictEqual(stats.averageResponseTime, 0);
    });

    it('should include uptime', () => {
      const stats = tracker.getStats();
      assert.ok(stats.uptime >= 0);
    });

    it('should calculate requests per second', () => {
      tracker.record(200, 100);
      const stats = tracker.getStats();
      assert.ok(stats.requestsPerSecond >= 0);
    });
  });

  describe('getSummary()', () => {
    it('should return formatted summary string', () => {
      tracker.record(200, 100);
      tracker.record(404, 200);
      const summary = tracker.getSummary({ funny: false });
      assert.ok(summary.includes('LOG-BHAI REQUEST SUMMARY'));
      assert.ok(summary.includes('Total Requests: 2'));
      assert.ok(summary.includes('Successful (2xx): 1'));
      assert.ok(summary.includes('Client Errors (4xx): 1'));
    });

    it('should include funny comment when enabled', () => {
      tracker.record(200, 100);
      tracker.record(200, 100);
      tracker.record(200, 100);
      const summary = tracker.getSummary({ funny: true });
      assert.ok(summary.includes('mast chal raha hai') || summary.includes('gadbad') || summary.includes('tabiyat'));
    });
  });

  describe('reset()', () => {
    it('should reset all counters', () => {
      tracker.record(200, 100);
      tracker.record(500, 200);
      tracker.reset();
      const stats = tracker.getStats();
      assert.strictEqual(stats.totalRequests, 0);
      assert.strictEqual(stats.successfulResponses, 0);
      assert.strictEqual(stats.serverErrors, 0);
    });
  });

  describe('Singleton instance', () => {
    it('should share state across imports', () => {
      statistics.record(200, 100);
      const stats = statistics.getStats();
      assert.strictEqual(stats.totalRequests, 1);
    });
  });
});