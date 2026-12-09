/**
 * ANSI color utilities for terminal output
 * Zero dependencies, lightweight
 */

const RESET = '\x1b[0m';

const COLORS = {
  // 2xx - Green
  success: '\x1b[32m',
  // 3xx - Cyan
  redirect: '\x1b[36m',
  // 4xx - Yellow
  clientError: '\x1b[33m',
  // 5xx - Red
  serverError: '\x1b[31m',
  // Slow request - Magenta/Bright
  slow: '\x1b[35m',
  // Timestamp - Gray
  timestamp: '\x1b[90m',
  // Method colors
  GET: '\x1b[32m',
  POST: '\x1b[34m',
  PUT: '\x1b[33m',
  PATCH: '\x1b[36m',
  DELETE: '\x1b[31m',
};

/**
 * Get color for HTTP status code
 * @param {number} statusCode
 * @returns {string} ANSI color code
 */
function getStatusColor(statusCode) {
  if (statusCode >= 200 && statusCode < 300) return COLORS.success;
  if (statusCode >= 300 && statusCode < 400) return COLORS.redirect;
  if (statusCode >= 400 && statusCode < 500) return COLORS.clientError;
  if (statusCode >= 500) return COLORS.serverError;
  return RESET;
}

/**
 * Get color for HTTP method
 * @param {string} method
 * @returns {string} ANSI color code
 */
function getMethodColor(method) {
  return COLORS[method.toUpperCase()] || RESET;
}

/**
 * Wrap text with color if enabled
 * @param {string} text
 * @param {string} colorCode
 * @param {boolean} enabled
 * @returns {string}
 */
function colorize(text, colorCode, enabled = true) {
  if (!enabled) return text;
  return `${colorCode}${text}${RESET}`;
}

/**
 * Format timestamp
 * @param {boolean} colorEnabled - Whether to apply ANSI colors
 * @param {boolean} timestampEnabled - Whether to include timestamp (separate from color)
 * @returns {string}
 */
function formatTimestamp(colorEnabled = true, timestampEnabled = true) {
  if (!timestampEnabled) return '';
  const now = new Date();
  const iso = now.toISOString();
  return colorize(`[${iso}]`, COLORS.timestamp, colorEnabled);
}

module.exports = {
  COLORS,
  RESET,
  getStatusColor,
  getMethodColor,
  colorize,
  formatTimestamp,
};