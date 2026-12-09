/**
 * Health check execution and debugging suggestions
 */

const http = require('http');
const https = require('https');

/**
 * Default health check configuration
 */
const DEFAULT_CHECK_OPTIONS = {
  method: 'GET',
  expectedStatus: 200,
  headers: {},
  timeout: 5000,
  skipLogging: true,
};

/**
 * Debugging suggestions based on status code
 * @param {number} statusCode
 * @param {number} responseTimeMs
 * @returns {string}
 */
function getDebugSuggestion(statusCode, responseTimeMs) {
  if (statusCode === 500) {
    return 'Bhai says: Server error - check your server logs, database queries, and error handling! 💀';
  }
  if (statusCode === 404) {
    return 'Bhai says: Route not found - check if the endpoint path is correct! 🔍';
  }
  if (statusCode === 401) {
    return 'Bhai says: Authentication required - check your auth headers or tokens! 🔐';
  }
  if (statusCode === 403) {
    return 'Bhai says: Access forbidden - check permissions for this endpoint! 🚫';
  }
  if (statusCode === 408 || statusCode === 504) {
    return 'Bhai says: Request timeout - check database or external API latency! ⏰';
  }
  if (statusCode >= 500) {
    return 'Bhai says: Server error - something went wrong on the server side! 💥';
  }
  if (statusCode >= 400) {
    return 'Bhai says: Client error - check the request format and parameters! ⚠️';
  }
  if (responseTimeMs > 1000) {
    return 'Bhai says: This endpoint is slow - investigate database queries or external calls! 🐌';
  }
  if (responseTimeMs > 500) {
    return 'Bhai says: A bit slow - consider optimizing this endpoint! 🐢';
  }
  return '';
}

/**
 * Execute a single health check
 * @param {Object} check - Check configuration
 * @param {string} baseUrl - Base URL (e.g., http://localhost:3000)
 * @returns {Promise<Object>} Result object
 */
async function executeHealthCheck(check, baseUrl) {
  const options = { ...DEFAULT_CHECK_OPTIONS, ...check };
  const url = `${baseUrl}${check.endpoint}`;
  const startTime = process.hrtime.bigint();

  return new Promise((resolve, reject) => {
    let req;
    let timeoutId;

    try {
      const parsedUrl = new URL(url);
      const protocol = parsedUrl.protocol === 'https:' ? https : http;
      const reqOptions = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method: options.method,
        headers: { ...options.headers, 'x-log-bhai-internal': 'health-check' },
        timeout: options.timeout,
      };

      req = protocol.request(reqOptions, (res) => {
        clearTimeout(timeoutId);
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          const endTime = process.hrtime.bigint();
          const responseTimeMs = Number(endTime - startTime) / 1_000_000;
          const actualStatus = res.statusCode;
          const expectedStatus = options.expectedStatus;
          const passed = actualStatus === expectedStatus;

          resolve({
            method: options.method,
            endpoint: check.endpoint,
            actualStatus,
            expectedStatus,
            responseTimeMs: Math.round(responseTimeMs),
            passed,
            suggestion: passed ? '' : getDebugSuggestion(actualStatus, responseTimeMs),
            error: null,
          });
        });
      });

      req.on('error', (err) => {
        clearTimeout(timeoutId);
        const endTime = process.hrtime.bigint();
        const responseTimeMs = Number(endTime - startTime) / 1_000_000;

        let suggestion = '';
        if (err.code === 'ECONNREFUSED') {
          suggestion = 'Bhai says: Connection refused - is the server running on the correct port? 🔌';
        } else if (err.code === 'ETIMEDOUT' || err.code === 'ESOCKETTIMEDOUT') {
          suggestion = 'Bhai says: Connection timed out - check for slow responses or blocking operations! ⏰';
        } else if (err.code === 'ENOTFOUND') {
          suggestion = 'Bhai says: Hostname not found - check your DNS or server address! 🌐';
        } else {
          suggestion = `Bhai says: Network error - ${err.message} 🌐`;
        }

        resolve({
          method: options.method,
          endpoint: check.endpoint,
          actualStatus: 0,
          expectedStatus: options.expectedStatus,
          responseTimeMs: Math.round(responseTimeMs),
          passed: false,
          suggestion,
          error: err.code,
        });
      });

      req.on('timeout', () => {
        clearTimeout(timeoutId);
        req.destroy(new Error('Request timeout'));
      });

      req.end();

      // Set the actual timeout
      timeoutId = setTimeout(() => {
        if (req) req.destroy();
      }, options.timeout);

    } catch (err) {
      clearTimeout(timeoutId);
      resolve({
        method: options.method,
        endpoint: check.endpoint,
        actualStatus: 0,
        expectedStatus: options.expectedStatus,
        responseTimeMs: 0,
        passed: false,
        suggestion: `Bhai says: Failed to parse URL - ${err.message}`,
        error: err.code,
      });
    }
  });
}

/**
 * Format health check results for terminal output
 * @param {Array<Object>} results
 * @param {Object} options - color, funny, etc.
 * @returns {string}
 */
function formatHealthCheckResults(results, options = {}) {
  const { color = true, funny = true } = options;
  const colorize = (text, code) => color ? `\x1b[${code}m${text}\x1b[0m` : text;

  const lines = [
    '',
    colorize('═══════════════════════════════════', '90'),
    colorize('🚀  LOG-BHAI STARTUP HEALTH CHECK', '36'),
    colorize('═══════════════════════════════════', '90'),
    '',
  ];

  let passed = 0;
  let failed = 0;
  let skipped = 0;

  for (const result of results) {
    if (result.skipped) {
      skipped++;
      const methodColor = colorize(result.method.padEnd(6), result.method === 'GET' ? '32' : '33');
      lines.push(
        `${methodColor} ${result.endpoint.padEnd(30)} ${colorize('⚠️ SKIP', '33')}  ${result.reason}`
      );
      continue;
    }

    const statusMatch = result.passed;
    const statusIcon = statusMatch ? colorize('✅', '32') : colorize('❌', '31');
    const statusText = statusMatch ? colorize('PASS', '32') : colorize('FAIL', '31');
    const methodColor = colorize(result.method.padEnd(6), result.method === 'GET' ? '32' : '33');
    const timeColor = colorize(`${result.responseTimeMs}ms`, result.responseTimeMs > 500 ? '35' : '90');

    if (statusMatch) passed++;
    else failed++;

    lines.push(
      `${methodColor} ${result.endpoint.padEnd(30)} ${statusIcon} ${statusText}   ${result.actualStatus} (${timeColor})`
    );

    if (!statusMatch && result.suggestion && funny) {
      lines.push(`   ${colorize('💡 ' + result.suggestion, '36')}`);
    }
  }

  lines.push(
    '',
    colorize('═══════════════════════════════════', '90'),
    `${passed} checks passed  •  ${failed} checks failed  •  ${skipped} skipped`,
    colorize('═══════════════════════════════════', '90'),
    '',
  );

  if (failed > 0 && funny) {
    lines.push(colorize('Bhai says: Some endpoints need attention! Fix them before deploying! 🛠️', '33'));
  } else if (passed > 0 && failed === 0 && funny) {
    lines.push(colorize('Bhai says: All checks passed! Server is ready to rock! 🥳', '32'));
  }

  return lines.join('\n');
}

/**
 * Validate check configuration (basic validation only - unsafe methods allowed at registration)
 * @param {Object} check
 * @returns {Object} { valid: boolean, error?: string }
 */
function validateCheck(check) {
  if (!check || typeof check !== 'object') {
    return { valid: false, error: 'Check must be an object' };
  }
  if (!check.endpoint || typeof check.endpoint !== 'string') {
    return { valid: false, error: 'Check must have an endpoint string' };
  }
  if (!check.endpoint.startsWith('/')) {
    return { valid: false, error: 'Endpoint must start with /' };
  }
  const method = (check.method || 'GET').toUpperCase();
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(method)) {
    return { valid: false, error: `Unsupported method: ${method}` };
  }
  // AllowUnsafe validation happens at execution time, not registration
  if (check.expectedStatus !== undefined && (typeof check.expectedStatus !== 'number' || check.expectedStatus < 100 || check.expectedStatus > 599)) {
    return { valid: false, error: 'expectedStatus must be a valid HTTP status code (100-599)' };
  }
  return { valid: true };
}

module.exports = {
  executeHealthCheck,
  formatHealthCheckResults,
  validateCheck,
  getDebugSuggestion,
  DEFAULT_CHECK_OPTIONS,
};