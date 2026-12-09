/**
 * Utility functions for log-bhai
 */

/**
 * Default sensitive parameter names to redact
 */
const DEFAULT_SENSITIVE_PARAMS = [
  'password',
  'passwd',
  'pwd',
  'token',
  'access_token',
  'refresh_token',
  'api_key',
  'apikey',
  'secret',
  'authorization',
  'auth',
  'credential',
  'key',
  'session',
  'cookie',
  'csrf',
  'xsrf',
];

/**
 * Redact sensitive query parameters from a URL
 * @param {string} url - Original URL
 * @param {string[]} sensitiveParams - Custom list of sensitive parameter names
 * @returns {string} URL with sensitive values redacted
 */
function redactSensitiveParams(url, sensitiveParams = DEFAULT_SENSITIVE_PARAMS) {
  try {
    const urlObj = new URL(url, 'http://localhost'); // Base URL for relative paths
    const params = new URLSearchParams(urlObj.search);

    let hasChanges = false;
    for (const param of sensitiveParams) {
      if (params.has(param)) {
        params.set(param, '[REDACTED]');
        hasChanges = true;
      }
    }

    if (hasChanges) {
      urlObj.search = params.toString();
      // Remove the base URL we added
      return urlObj.pathname + urlObj.search + urlObj.hash;
    }
    return url;
  } catch {
    // If URL parsing fails, return original
    return url;
  }
}

/**
 * Normalize URL for logging (removes sensitive params)
 * @param {string} url
 * @param {Object} options
 * @returns {string}
 */
function normalizeUrlForLogging(url, options = {}) {
  const {
    redactParams = true,
    sensitiveParams = DEFAULT_SENSITIVE_PARAMS,
  } = options;

  if (!redactParams) return url;

  return redactSensitiveParams(url, sensitiveParams);
}

module.exports = {
  DEFAULT_SENSITIVE_PARAMS,
  redactSensitiveParams,
  normalizeUrlForLogging,
};