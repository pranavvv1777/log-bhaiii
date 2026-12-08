/**
 * log-bhai - Lightweight, funny HTTP request logger with desi personality 🥳
 *
 * @module log-bhai
 * @example
 * // Express
 * const express = require('express');
 * const logBhai = require('log-bhai');
 *
 * const app = express();
 * app.use(logBhai());
 * app.get('/', (req, res) => res.send('Hello Bhai!'));
 * app.listen(3000);
 *
 * @example
 * // Native HTTP
 * const { createLoggedServer } = require('log-bhai');
 *
 * const server = createLoggedServer((req, res) => {
 *   res.writeHead(200);
 *   res.end('Hello Bhai!');
 * });
 * server.listen(3000);
 */

const { createMiddleware } = require('./middleware');
const { wrapHandler, createLoggedServer } = require('./native-http');
const { statistics } = require('./statistics');
const { getFunnyMessage } = require('./messages');

/**
 * Main export - Express/Connect middleware factory
 * @param {Object} options - Configuration options
 * @returns {Function} Middleware function
 */
function logBhai(options) {
  return createMiddleware(options);
}

// Attach additional utilities
logBhai.wrapHandler = wrapHandler;
logBhai.createLoggedServer = createLoggedServer;
logBhai.statistics = statistics;
logBhai.getFunnyMessage = getFunnyMessage;

// Expose version
logBhai.version = require('../package.json').version;

module.exports = logBhai;