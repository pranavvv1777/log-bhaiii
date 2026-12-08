/**
 * Express/Connect middleware for HTTP request logging
 * Handles request/response lifecycle with finish/close events
 */

const { buildLogLine, safeLog } = require('./logger');
const { statistics } = require('./statistics');

/**
 * Default configuration
 */
const DEFAULT_OPTIONS = {
  color: true,
  funny: true,
  timestamp: true,
  slowThreshold: 500,
  showSummary: false,
  // Use a function that dynamically calls console.log to support test mocking
  logger: (msg) => console.log(msg),
};

/**
 * Validate and merge options
 * @param {Object} userOptions
 * @returns {Object}
 */
function normalizeOptions(userOptions = {}) {
  const options = { ...DEFAULT_OPTIONS, ...userOptions };

  // Validate slowThreshold
  if (typeof options.slowThreshold !== 'number' || options.slowThreshold < 0) {
    options.slowThreshold = DEFAULT_OPTIONS.slowThreshold;
  }

  // Validate logger is a function
  if (typeof options.logger !== 'function') {
    options.logger = DEFAULT_OPTIONS.logger;
  }

  // Validate boolean options
  ['color', 'funny', 'timestamp', 'showSummary'].forEach((key) => {
    if (typeof options[key] !== 'boolean') {
      options[key] = DEFAULT_OPTIONS[key];
    }
  });

  return options;
}

/**
 * Create the middleware function
 * @param {Object} options
 * @returns {Function} Express middleware
 */
function createMiddleware(options = {}) {
  const opts = normalizeOptions(options);

  return function logBhaiMiddleware(req, res, next) {
    // Start high-resolution timer
    const startTime = process.hrtime.bigint();

    // Track if we've already logged this request
    let logged = false;

    /**
     * Log the request completion
     * @param {number} statusCode
     */
    const logRequest = (statusCode) => {
      if (logged) return;
      logged = true;

      const endTime = process.hrtime.bigint();
      const responseTimeMs = Number(endTime - startTime) / 1_000_000; // Convert ns to ms

      // Get URL (handle both Express and native)
      const url = req.originalUrl || req.url;

      // Build log line
      const logLine = buildLogLine({
        method: req.method,
        url,
        statusCode,
        responseTimeMs: Math.round(responseTimeMs),
        options: opts,
      });

      // Log it safely
      safeLog(opts.logger, logLine);

      // Update statistics
      statistics.record(statusCode, Math.round(responseTimeMs), opts.slowThreshold);

      // Show summary if enabled (periodic or on demand)
      // For now, we'll let the user call getSummary() manually
    };

    // Listen for response finish (successful completion)
    res.on('finish', () => {
      logRequest(res.statusCode);
    });

    // Listen for close (connection closed prematurely)
    res.on('close', () => {
      // If not already finished, it was interrupted
      if (!res.writableEnded) {
        logRequest(499); // Custom code for client closed request
      }
    });

    // Call next to continue the middleware chain
    next();
  };
}

module.exports = {
  createMiddleware,
  DEFAULT_OPTIONS,
  normalizeOptions,
};