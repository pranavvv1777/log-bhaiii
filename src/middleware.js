/**
 * Express/Connect middleware for HTTP request logging
 * Handles request/response lifecycle with finish/close events
 */

const { buildLogLine, safeLog } = require('./logger');
const { StatisticsTracker } = require('./statistics');
const { normalizeUrlForLogging, DEFAULT_SENSITIVE_PARAMS } = require('./utils');
const {
  executeHealthCheck,
  formatHealthCheckResults,
  validateCheck,
} = require('./health-checks');

/**
 * Default configuration
 */
const DEFAULT_OPTIONS = {
  color: true,
  funny: true,
  timestamp: true,
  slowThreshold: 500,
  summaryInterval: 0, // 0 = disabled, >0 = interval in ms for periodic summary
  redactParams: true,
  sensitiveParams: DEFAULT_SENSITIVE_PARAMS,
  // Startup scan options
  startupScan: false,
  healthChecks: [],
  skipLogging: false, // If true, health check requests won't be logged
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

  // Validate summaryInterval
  if (typeof options.summaryInterval !== 'number' || options.summaryInterval < 0) {
    options.summaryInterval = DEFAULT_OPTIONS.summaryInterval;
  }

  // Validate logger is a function
  if (typeof options.logger !== 'function') {
    options.logger = DEFAULT_OPTIONS.logger;
  }

  // Validate boolean options
  ['color', 'funny', 'timestamp', 'showSummary', 'redactParams', 'startupScan', 'skipLogging'].forEach((key) => {
    if (typeof options[key] !== 'boolean') {
      options[key] = DEFAULT_OPTIONS[key];
    }
  });

  // Validate sensitiveParams is an array
  if (!Array.isArray(options.sensitiveParams)) {
    options.sensitiveParams = DEFAULT_OPTIONS.sensitiveParams;
  }

  // Validate healthChecks is an array
  if (!Array.isArray(options.healthChecks)) {
    options.healthChecks = DEFAULT_OPTIONS.healthChecks;
  }

  return options;
}

/**
 * Create the middleware function with its own statistics tracker
 * @param {Object} options
 * @returns {Function} Express middleware
 */
function createMiddleware(options = {}) {
  const opts = normalizeOptions(options);

  // Create a new statistics tracker instance for this middleware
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
      // Don't prevent process exit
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

  // Health check registration
  let registeredChecks = [];

  function registerCheck(check) {
    const validation = validateCheck(check);
    if (!validation.valid) {
      throw new Error(`Invalid health check: ${validation.error}`);
    }
    registeredChecks.push({ ...check, method: (check.method || 'GET').toUpperCase() });
    return middleware; // Allow chaining
  }

  // Validate config health checks at startup
  function validateConfigChecks() {
    for (const check of opts.healthChecks) {
      const validation = validateCheck(check);
      if (!validation.valid) {
        throw new Error(`Invalid config health check: ${validation.error}`);
      }
    }
  }

  async function runStartupChecks(baseUrl) {
    if (!baseUrl) {
      throw new Error('runStartupChecks requires a baseUrl (e.g., http://localhost:3000)');
    }

    // Validate config checks
    validateConfigChecks();

    // Combine registered checks with config checks
    // Ensure config checks have default method
    const allChecks = [
      ...registeredChecks,
      ...opts.healthChecks.map(c => ({ ...c, method: (c.method || 'GET').toUpperCase() }))
    ];

    if (allChecks.length === 0) {
      if (opts.startupScan) {
        safeLog(opts.logger, 'ℹ️  LOG-BHAI: No health checks configured');
      }
      return [];
    }

    // Filter out unsafe methods unless explicitly allowed
    const safeChecks = allChecks.map(check => {
      if (check.method !== 'GET' && !check.allowUnsafe) {
        return { ...check, skipped: true, reason: `${check.method} not tested by default (use allowUnsafe: true)` };
      }
      return check;
    });

    const results = [];
    for (const check of safeChecks) {
      if (check.skipped) {
        results.push(check);
        continue;
      }
      const result = await executeHealthCheck(check, baseUrl);
      results.push(result);
    }

    return results;
  }

  function formatStartupResults(results) {
    return formatHealthCheckResults(results, { color: opts.color, funny: opts.funny });
  }

  const middleware = function logBhaiMiddleware(req, res, next) {
    // Check if this is an internal health check request that should be skipped
    if (opts.skipLogging && req.headers['x-log-bhai-internal'] === 'health-check') {
      return next();
    }

    // Start high-resolution timer
    const startTime = process.hrtime.bigint();

    // Track if we've already logged this request
    let logged = false;
    let responseFinished = false;

    /**
     * Log the request completion
     * @param {number} statusCode
     */
    const logRequest = (statusCode) => {
      if (logged) return;
      logged = true;

      const endTime = process.hrtime.bigint();
      const responseTimeMs = Number(endTime - startTime) / 1_000_000; // Convert ns to ms

      // Get URL (handle both Express and native) and redact sensitive params
      const rawUrl = req.originalUrl || req.url;
      const url = normalizeUrlForLogging(rawUrl, {
        redactParams: opts.redactParams,
        sensitiveParams: opts.sensitiveParams,
      });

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
    };

    // Track response finish
    const onFinish = () => {
      responseFinished = true;
      logRequest(res.statusCode);
      cleanup();
    };

    // Track premature close
    const onClose = () => {
      // If not already finished, it was interrupted
      if (!responseFinished && !res.writableEnded) {
        logRequest(499); // Custom code for client closed request
      }
      cleanup();
    };

    function cleanup() {
      // Remove listeners to prevent memory leaks
      res.removeListener('finish', onFinish);
      res.removeListener('close', onClose);
    }

    // Use 'once' to ensure listeners are called at most once
    res.once('finish', onFinish);
    res.once('close', onClose);

    // Call next to continue the middleware chain
    next();
  };

  // Attach statistics and cleanup functions to middleware for external access
  middleware.statistics = statistics;
  middleware.stopSummaryTimer = stopSummaryTimer;
  middleware.registerCheck = registerCheck;
  middleware.runStartupChecks = runStartupChecks;
  middleware.formatStartupResults = formatStartupResults;

  return middleware;
}

module.exports = {
  createMiddleware,
  DEFAULT_OPTIONS,
  normalizeOptions,
};