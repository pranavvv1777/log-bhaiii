/**
 * Native Node.js HTTP server wrapper
 * Allows log-bhai to work without Express
 */

const { buildLogLine, safeLog } = require('./logger');
const { StatisticsTracker } = require('./statistics');
const { normalizeOptions } = require('./middleware');
const { normalizeUrlForLogging, DEFAULT_SENSITIVE_PARAMS } = require('./utils');

/**
 * Wrap a native Node.js request handler with log-bhai logging
 * @param {Function} handler - Original request handler (req, res)
 * @param {Object} options - log-bhai options
 * @returns {Object} { wrappedHandler, statistics, stopSummaryTimer }
 */
function wrapHandler(handler, options = {}) {
  const opts = normalizeOptions(options);

  // Create a new statistics tracker instance for this handler
  const statistics = new StatisticsTracker();

  // Summary interval timer (if enabled)
  let summaryTimer = null;

  function startSummaryTimer() {
    if (opts.summaryInterval > 0) {
      summaryTimer = setInterval(() => {
        if (statistics.getStats().totalRequests > 0) {
          safeLog(opts.logger, statistics.getSummary({ funny: true, colorize: opts.color }));
        }
      }, opts.summaryInterval);
      summaryTimer.unref();
    }
  }

  function stopSummaryTimer() {
    if (summaryTimer) {
      clearInterval(summaryTimer);
      summaryTimer = null;
    }
  }

  startSummaryTimer();

  const loggedHandler = function loggedHandler(req, res) {
    const startTime = process.hrtime.bigint();
    let logged = false;
    let responseFinished = false;

    const logRequest = (statusCode) => {
      if (logged) return;
      logged = true;

      const endTime = process.hrtime.bigint();
      const responseTimeMs = Number(endTime - startTime) / 1_000_000;

      const rawUrl = req.url;
      const url = normalizeUrlForLogging(rawUrl, {
        redactParams: opts.redactParams,
        sensitiveParams: opts.sensitiveParams,
      });

      const logLine = buildLogLine({
        method: req.method,
        url,
        statusCode,
        responseTimeMs: Math.round(responseTimeMs),
        options: opts,
      });

      safeLog(opts.logger, logLine);
      statistics.record(statusCode, Math.round(responseTimeMs), opts.slowThreshold);
    };

    const onFinish = () => {
      responseFinished = true;
      logRequest(res.statusCode);
      cleanup();
    };

    const onClose = () => {
      if (!responseFinished && !res.writableEnded) {
        logRequest(499);
      }
      cleanup();
    };

    function cleanup() {
      res.removeListener('finish', onFinish);
      res.removeListener('close', onClose);
    }

    res.once('finish', onFinish);
    res.once('close', onClose);

    try {
      handler(req, res);
    } catch (err) {
      if (!logged) {
        logRequest(500);
      }
      throw err;
    }
  };

  // Attach statistics and cleanup
  loggedHandler.statistics = statistics;
  loggedHandler.stopSummaryTimer = stopSummaryTimer;

  return loggedHandler;
}

/**
 * Create a logged HTTP server
 * @param {Function} handler - Request handler
 * @param {Object} options - log-bhai options
 * @returns {Object} { server, statistics, stopSummaryTimer }
 */
function createLoggedServer(handler, options = {}) {
  // Lazy require to avoid hard dependency
  const http = require('http');
  const wrapped = wrapHandler(handler, options);
  const server = http.createServer(wrapped);

  return {
    server,
    statistics: wrapped.statistics,
    stopSummaryTimer: wrapped.stopSummaryTimer,
  };
}

module.exports = {
  wrapHandler,
  createLoggedServer,
};