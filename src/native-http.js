/**
 * Native Node.js HTTP server wrapper
 * Allows log-bhai to work without Express
 */

const { buildLogLine, safeLog } = require('./logger');
const { statistics } = require('./statistics');
const { normalizeOptions } = require('./middleware');

/**
 * Wrap a native Node.js request handler with log-bhai logging
 * @param {Function} handler - Original request handler (req, res)
 * @param {Object} options - log-bhai options
 * @returns {Function} Wrapped handler
 */
function wrapHandler(handler, options = {}) {
  const opts = normalizeOptions(options);

  return function loggedHandler(req, res) {
    const startTime = process.hrtime.bigint();
    let logged = false;

    const logRequest = (statusCode) => {
      if (logged) return;
      logged = true;

      const endTime = process.hrtime.bigint();
      const responseTimeMs = Number(endTime - startTime) / 1_000_000;

      const logLine = buildLogLine({
        method: req.method,
        url: req.url,
        statusCode,
        responseTimeMs: Math.round(responseTimeMs),
        options: opts,
      });

      safeLog(opts.logger, logLine);
      statistics.record(statusCode, Math.round(responseTimeMs), opts.slowThreshold);
    };

    // Track finish
    res.on('finish', () => {
      logRequest(res.statusCode);
    });

    // Track premature close
    res.on('close', () => {
      if (!res.writableEnded) {
        logRequest(499);
      }
    });

    // Call original handler
    try {
      handler(req, res);
    } catch (err) {
      // If handler throws synchronously, log as 500
      if (!logged) {
        logRequest(500);
      }
      // Re-throw to let Node.js handle it
      throw err;
    }
  };
}

/**
 * Create a logged HTTP server
 * @param {Function} handler - Request handler
 * @param {Object} options - log-bhai options
 * @returns {http.Server}
 */
function createLoggedServer(handler, options = {}) {
  // Lazy require to avoid hard dependency
  const http = require('http');
  const wrappedHandler = wrapHandler(handler, options);
  return http.createServer(wrappedHandler);
}

module.exports = {
  wrapHandler,
  createLoggedServer,
};