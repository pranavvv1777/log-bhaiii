/**
 * In-memory request statistics tracker
 * Can be used as singleton or instantiated per middleware instance
 */

class StatisticsTracker {
  constructor() {
    this.reset();
  }

  /**
   * Reset all statistics
   */
  reset() {
    this.stats = {
      totalRequests: 0,
      successfulResponses: 0,    // 2xx
      redirectResponses: 0,      // 3xx
      clientErrors: 0,           // 4xx
      serverErrors: 0,           // 5xx
      totalResponseTime: 0,      // Sum of all response times in ms
      slowRequests: 0,           // Requests exceeding slowThreshold
      startTime: Date.now(),     // When tracking started
    };
  }

  /**
   * Record a completed request
   * @param {number} statusCode
   * @param {number} responseTimeMs
   * @param {number} slowThreshold
   */
  record(statusCode, responseTimeMs, slowThreshold = 500) {
    this.stats.totalRequests++;
    this.stats.totalResponseTime += responseTimeMs;

    if (statusCode >= 200 && statusCode < 300) {
      this.stats.successfulResponses++;
    } else if (statusCode >= 300 && statusCode < 400) {
      this.stats.redirectResponses++;
    } else if (statusCode >= 400 && statusCode < 500) {
      this.stats.clientErrors++;
    } else if (statusCode >= 500) {
      this.stats.serverErrors++;
    }

    if (responseTimeMs > slowThreshold) {
      this.stats.slowRequests++;
    }
  }

  /**
   * Get current statistics
   * @returns {Object}
   */
  getStats() {
    const { totalRequests, totalResponseTime, startTime, ...rest } = this.stats;
    const avgResponseTime = totalRequests > 0 ? totalResponseTime / totalRequests : 0;
    const uptimeMs = Date.now() - startTime;

    return {
      ...rest,
      totalRequests,
      averageResponseTime: Math.round(avgResponseTime * 100) / 100, // 2 decimal places
      uptime: Math.round(uptimeMs / 1000), // seconds
      requestsPerSecond: totalRequests > 0 ? Math.round((totalRequests / uptimeMs) * 1000 * 100) / 100 : 0,
    };
  }

  /**
   * Get formatted summary string
   * @param {Object} options - colorize, funny
   * @returns {string}
   */
  getSummary(options = {}) {
    const { colorize = false, funny = true } = options;
    const s = this.getStats();

    const lines = [
      '',
      '═══════════════════════════════════',
      '📊  LOG-BHAI REQUEST SUMMARY',
      '═══════════════════════════════════',
      `⏱️  Uptime: ${s.uptime}s`,
      `📥  Total Requests: ${s.totalRequests}`,
      `✅  Successful (2xx): ${s.successfulResponses}`,
      `↪️  Redirects (3xx): ${s.redirectResponses}`,
      `⚠️  Client Errors (4xx): ${s.clientErrors}`,
      `💥  Server Errors (5xx): ${s.serverErrors}`,
      `⚡  Avg Response Time: ${s.averageResponseTime}ms`,
      `🐌  Slow Requests: ${s.slowRequests}`,
      `🚀  Requests/sec: ${s.requestsPerSecond}`,
      '═══════════════════════════════════',
      '',
    ];

    if (funny && s.totalRequests > 0) {
      const successRate = ((s.successfulResponses / s.totalRequests) * 100).toFixed(1);
      let comment = '';
      if (successRate >= 95) comment = 'Bhai, server mast chal raha hai! 🥳';
      else if (successRate >= 80) comment = 'Thoda dhyaan de bhai, errors aa rahe hain! 😅';
      else comment = 'Arre bhai, server toh gadbad hai! 💀';
      lines.splice(lines.length - 1, 0, `💬  ${comment}`);
    }

    return lines.join('\n');
  }
}

// Export class and a default singleton for backward compatibility
const statistics = new StatisticsTracker();

module.exports = {
  StatisticsTracker,
  statistics,
};