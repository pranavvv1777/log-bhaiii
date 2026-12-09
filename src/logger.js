/**
 * Core logging logic - formats and outputs log lines
 * Uses colors.js and messages.js for personality
 */

const {
  getStatusColor,
  getMethodColor,
  colorize,
  formatTimestamp,
} = require('./colors');

const { getFunnyMessage } = require('./messages');

/**
 * Build a single log line for a completed request
 * @param {Object} params
 * @param {string} params.method - HTTP method
 * @param {string} params.url - Request URL
 * @param {number} params.statusCode - Response status code
 * @param {number} params.responseTimeMs - Duration in milliseconds
 * @param {Object} params.options - Configuration options
 * @returns {string} Formatted log line
 */
function buildLogLine({ method, url, statusCode, responseTimeMs, options }) {
  const {
    color: useColor = true,
    funny: useFunny = true,
    timestamp: useTimestamp = true,
    slowThreshold = 500,
  } = options;

  const parts = [];

  // Timestamp - use useTimestamp for visibility, useColor for coloring
  if (useTimestamp) {
    parts.push(formatTimestamp(useColor, useTimestamp));
  }

  // Method (colored)
  const methodColor = getMethodColor(method);
  parts.push(colorize(method.toUpperCase().padEnd(6), methodColor, useColor));

  // URL
  parts.push(url);

  // Status code (colored by category)
  const statusColor = getStatusColor(statusCode);
  parts.push(colorize(String(statusCode), statusColor, useColor));

  // Response time
  const timeStr = `${responseTimeMs}ms`;
  const isSlow = responseTimeMs > slowThreshold;
  const timeColor = isSlow ? '\x1b[35m' : (useColor ? '\x1b[90m' : ''); // Magenta for slow, gray for normal
  parts.push(colorize(timeStr, timeColor, useColor));

  // Funny message
  if (useFunny) {
    const funnyMsg = getFunnyMessage(statusCode);
    parts.push(colorize(funnyMsg, statusColor, useColor));
  }

  // Slow warning
  if (isSlow) {
    const slowMsg = `🐌 Oye bhai! This request took ${responseTimeMs}ms. Kuch toh optimize kar!`;
    parts.push(colorize(slowMsg, '\x1b[35m', useColor)); // Magenta
  }

  return parts.join(' ');
}

/**
 * Safe logging - never throws, catches all errors
 * @param {Function} loggerFn - Custom logger or console.log
 * @param {string} message
 */
function safeLog(loggerFn, message) {
  try {
    loggerFn(message);
  } catch (err) {
    // Last resort - don't crash the app
    // eslint-disable-next-line no-console
    console.error('[log-bhai] Logging failed:', err.message);
  }
}

module.exports = {
  buildLogLine,
  safeLog,
};