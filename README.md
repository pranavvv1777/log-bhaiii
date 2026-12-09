# log-bhai 🥳

> A lightweight, funny, developer-friendly HTTP request logger for Node.js with a desi personality.

[![npm version](https://img.shields.io/npm/v/log-bhai.svg)](https://www.npmjs.com/package/log-bhai)
[![license](https://img.shields.io/npm/l/log-bhai.svg)](https://github.com/shanmuka17/log-bhai/blob/main/LICENSE)
[![node version](https://img.shields.io/node/v/log-bhai.svg)](https://nodejs.org)

---

## 🎯 Why log-bhai?

Most loggers are boring. They output plain text like `GET /users 200 15ms`. **log-bhai** does that too — but with *personality*:

```
GET    /api/users     200    15ms    Wah bhai, request successful! 🥳
POST   /api/users     201    45ms    Bhai ne naya resource bana diya! 🚀
GET    /api/ghost     404    8ms     Bhai, ye endpoint toh mila hi nahi! 💀
GET    /api/slow      200    1200ms  🐌 Oye bhai! This request took 1200ms. Kuch toh optimize kar!
```

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| **Zero Dependencies** | Pure Node.js, no `node_modules` bloat |
| **Express & Native** | Works with Express.js *and* raw `http` module |
| **Funny Messages** | Desi Hindi-English responses for every status code |
| **Colorful Output** | ANSI colors: Green (2xx), Cyan (3xx), Yellow (4xx), Red (5xx) |
| **Slow Detection** | Warns when requests exceed your threshold |
| **Statistics** | In-memory request stats (total, errors, avg time, RPS) |
| **Per-Instance Stats** | Each middleware instance has its own statistics |
| **Sensitive Data Redaction** | Automatically redacts passwords, tokens, API keys from query strings |
| **Startup Health Checks** | Register and run safe endpoint health checks at startup |
| **Safe** | Never crashes your app — logging failures are caught |
| **Tiny** | ~2KB gzipped |

---

## 📦 Installation

```bash
npm install log-bhai
```

Requires **Node.js 18+** (LTS).

---

## 🚀 Quick Start

### Express.js

```javascript
const express = require('express');
const logBhai = require('log-bhai');

const app = express();

// Simple usage
app.use(logBhai());

// Or with options
app.use(logBhai({
  color: true,
  funny: true,
  timestamp: true,
  slowThreshold: 500,
  redactParams: true,        // Redact sensitive query params
  sensitiveParams: ['password', 'token', 'api_key', 'secret'], // Custom list
}));

app.get('/users', (req, res) => {
  res.json([{ name: 'Rahul' }, { name: 'Priya' }]);
});

// Access per-instance statistics
const mw = logBhai({ color: true });
app.use(mw);
app.get('/stats', (req, res) => res.json(mw.statistics.getStats()));

app.listen(3000, () => console.log('Server running on port 3000'));
```

### Native Node.js (No Express!)

```javascript
const { createLoggedServer } = require('log-bhai');

const { server, statistics } = createLoggedServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Hello Bhai! 🥳' }));
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
}, {
  color: true,
  funny: true,
  redactParams: true,
});

server.listen(3000, () => console.log('Server running on port 3000'));

// Access statistics
setInterval(() => console.log(statistics.getSummary()), 10000);
```

---

## ⚙️ Configuration

```javascript
app.use(logBhai({
  color: true,              // Enable ANSI colors
  funny: true,              // Enable funny messages
  timestamp: true,          // Show ISO timestamp
  slowThreshold: 500,       // Warn if request > 500ms
  redactParams: true,       // Redact sensitive query parameters
  sensitiveParams: ['password', 'token', 'api_key'], // Custom sensitive params
  summaryInterval: 0,       // Periodic summary interval (ms), 0 = disabled
  logger: console.log,      // Custom logger function
  // Startup Scan options
  startupScan: false,       // Enable startup health checks logging
  healthChecks: [],         // Array of health check configs
}));
```

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `color` | `boolean` | `true` | Colorize output |
| `funny` | `boolean` | `true` | Show funny messages |
| `timestamp` | `boolean` | `true` | Prefix with ISO timestamp |
| `slowThreshold` | `number` | `500` | Ms before slow warning |
| `redactParams` | `boolean` | `true` | Redact sensitive query params |
| `sensitiveParams` | `string[]` | See below | Custom sensitive parameter names |
| `summaryInterval` | `number` | `0` | Periodic summary interval (ms) |
| `logger` | `function` | `console.log` | Custom log function |
| `startupScan` | `boolean` | `false` | Log "No health checks configured" if enabled |
| `healthChecks` | `object[]` | `[]` | Array of health check configurations |

### Health Check Configuration

Each object in `healthChecks` array (or registered via `registerCheck()`):

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `method` | `string` | `'GET'` | HTTP method (GET, POST, PUT, PATCH, DELETE) |
| `endpoint` | `string` | **Required** | Endpoint path (must start with `/`) |
| `expectedStatus` | `number` | `200` | Expected HTTP status code |
| `headers` | `object` | `{}` | Custom request headers |
| `timeout` | `number` | `5000` | Request timeout in ms |
| `allowUnsafe` | `boolean` | `false` | Allow non-GET methods (safety) |

**Safety:** Only `GET` requests run by default. Other methods require `allowUnsafe: true`.

### Default Sensitive Parameters

These are automatically redacted from query strings:

```javascript
['password', 'passwd', 'pwd', 'token', 'access_token', 'refresh_token',
 'api_key', 'apikey', 'secret', 'authorization', 'auth', 'credential',
 'key', 'session', 'cookie', 'csrf', 'xsrf']
```

### Custom Sensitive Parameters

```javascript
app.use(logBhai({
  redactParams: true,
  sensitiveParams: ['my_custom_token', 'secret_key'], // Replaces defaults
}));
```

---

## 📊 Statistics API

### Per-Instance Statistics (Recommended)

```javascript
const logBhai = require('log-bhai');

// Create middleware with its own statistics
const mw = logBhai({ color: true });
app.use(mw);

// Access statistics from this middleware instance
app.get('/stats', (req, res) => res.json(mw.statistics.getStats()));
app.get('/summary', (req, res) => {
  res.set('Content-Type', 'text/plain');
  res.send(mw.statistics.getSummary({ funny: true, colorize: false }));
});
```

### Global Statistics (Backward Compatible)

```javascript
const logBhai = require('log-bhai');

// Uses global singleton (shared across all instances)
const stats = logBhai.statistics.getStats();
// {
//   totalRequests: 150,
//   successfulResponses: 142,
//   redirectResponses: 3,
//   clientErrors: 4,
//   serverErrors: 1,
//   averageResponseTime: 45.2,
//   slowRequests: 2,
//   uptime: 3600,
//   requestsPerSecond: 0.04
// }

// Get formatted summary
console.log(logBhai.statistics.getSummary({ funny: true, colorize: true }));

// Reset stats (e.g., for testing)
logBhai.statistics.reset();
```

### Create Your Own Statistics Tracker

```javascript
const { StatisticsTracker } = require('log-bhai');

const myStats = new StatisticsTracker();
// Use myStats.record(), myStats.getStats(), myStats.getSummary()
```

---

## 🔒 Sensitive Data Protection

By default, log-bhai redacts sensitive query parameters:

```javascript
// Request: GET /api/user?password=secret123&token=abc&name=john
// Log output: GET /api/user?password=[REDACTED]&token=[REDACTED]&name=john
```

- **Never logs request bodies** (by design)
- **Never logs Authorization headers** (by design)
- **Query parameters redacted** by default
- **Customizable** sensitive parameter list

---

## 🎨 Sample Output

### Colorful Terminal (Default)

```
[2024-01-15T10:30:45.123Z] GET    /api/users     200    15ms    Wah bhai, request successful! 🥳
[2024-01-15T10:30:46.456Z] POST   /api/users     201    45ms    Bhai ne naya resource bana diya! 🚀
[2024-01-15T10:30:47.789Z] GET    /api/ghost     404    8ms     Bhai, ye endpoint toh mila hi nahi! 💀
[2024-01-15T10:30:48.012Z] GET    /api/slow      200    1200ms  🐌 Oye bhai! This request took 1200ms. Kuch toh optimize kar!
[2024-01-15T10:30:49.001Z] GET    /login?password=[REDACTED]  200    5ms   Wah bhai, request successful! 🥳
```

### No Colors / No Funny

```bash
GET    /api/users     200    15ms
POST   /api/users     201    45ms
GET    /api/ghost     404    8ms
```

---

## 🧪 Running Examples

```bash
# Express example (port 3000)
npm run example:express

# Native HTTP example (port 4000)
npm run example:native
```

Then hit endpoints:
- `GET  http://localhost:3000/`
- `GET  http://localhost:3000/users`
- `POST http://localhost:3000/users` (with JSON body)
- `GET  http://localhost:3000/slow` (triggers warning)
- `GET  http://localhost:3000/error` (500)
- `GET  http://localhost:3000/stats` (JSON stats)
- `GET  http://localhost:3000/summary` (formatted summary)

---

## 🧰 Advanced Usage

### Custom Logger (Winston, Pino, File, etc.)

```javascript
const fs = require('fs');
const logBhai = require('log-bhai');

const logStream = fs.createWriteStream('requests.log', { flags: 'a' });

app.use(logBhai({
  logger: (msg) => logStream.write(msg + '\n'),
  color: false,    // No ANSI codes in files
  funny: false,    // Clean logs
}));
```

### Access Funny Messages Directly

```javascript
const { getFunnyMessage } = require('log-bhai');

console.log(getFunnyMessage(200)); // "Wah bhai, request successful! 🥳"
console.log(getFunnyMessage(418)); // "Status 418 - Bhai, ye kya ho gaya? 🤷"
```

### Wrap Existing Native Handler

```javascript
const http = require('http');
const { wrapHandler } = require('log-bhai');

const myHandler = (req, res) => {
  // Your existing logic
};

const server = http.createServer(wrapHandler(myHandler, { color: true }));
server.listen(3000);

// Access per-handler statistics
console.log(wrappedHandler.statistics.getSummary());
```

### Periodic Summary

```javascript
const mw = logBhai({
  summaryInterval: 30000, // Print summary every 30 seconds
  color: true,
});

// Or manually trigger summary
process.on('SIGINT', () => {
  console.log(mw.statistics.getSummary({ funny: true, colorize: true }));
  process.exit(0);
});
```

### Startup Health Checks

Log-bhai can run safe health checks on your API endpoints at startup to catch issues early.

```javascript
const express = require('express');
const logBhai = require('log-bhai');

const app = express();

// Create middleware with health checks
const mw = logBhai({
  startupScan: true,
  color: true,
  funny: true,
});

// Register health checks programmatically (recommended)
mw.registerCheck({ endpoint: '/health', expectedStatus: 200 });
mw.registerCheck({ endpoint: '/api/users', expectedStatus: 200 });
mw.registerCheck({ endpoint: '/api/orders', expectedStatus: 200 });

app.use(mw);

// Define your routes
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/api/users', (req, res) => res.json([{ name: 'Rahul' }]));
app.get('/api/orders', (req, res) => res.json([]));

// Start server and run checks AFTER listening
const PORT = 3000;
const server = app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  
  // Run health checks - must call AFTER server.listen()
  const results = await mw.runStartupChecks(`http://localhost:${PORT}`);
  console.log(mw.formatStartupResults(results));
});
```

**Output:**
```
🚀  LOG-BHAI STARTUP HEALTH CHECK

GET    /health              ✅ PASS   200 (12ms)
GET    /api/users           ✅ PASS   200 (8ms)
GET    /api/orders          ❌ FAIL   500 (45ms)
   💡 Bhai says: Server error - check your server logs, database queries, and error handling! 💀

═══════════════════════════════════
2 checks passed  •  1 checks failed  •  0 skipped
═══════════════════════════════════

Bhai says: Some endpoints need attention! Fix them before deploying! 🛠️
```

#### Config-Based Health Checks (Alternative)

```javascript
const mw = logBhai({
  startupScan: true,
  healthChecks: [
    { endpoint: '/health', expectedStatus: 200 },
    { endpoint: '/api/users', expectedStatus: 200 },
  ],
});
app.use(mw);
```

#### Safety Features

- **Only runs explicitly configured checks** — never auto-tests all endpoints
- **Defaults to GET only** — `POST`/`PUT`/`PATCH`/`DELETE` require `allowUnsafe: true`
- **Runs after server.listen()** — checks execute after server is ready
- **No self-logging** — health check requests don't appear in request logs
- **Custom headers** — for authenticated endpoints
- **Timeouts** — prevents hanging on slow endpoints

---

## 🏗️ Architecture

```
log-bhai/
├── src/
│   ├── index.js         # Main entry point
│   ├── middleware.js    # Express/Connect middleware
│   ├── logger.js        # Log line formatting
│   ├── colors.js        # ANSI color utilities
│   ├── messages.js      # Funny status code messages
│   ├── statistics.js    # In-memory stats tracker
│   ├── native-http.js   # Native HTTP wrapper
│   ├── utils.js         # URL redaction utilities
│   └── health-checks.js # Startup health check logic
├── test/                # Node.js built-in test runner
├── examples/            # Runnable examples
└── package.json
```

### How It Works

1. **Middleware** captures `req` and starts `process.hrtime.bigint()`
2. Listens to `res.once('finish')` (normal) and `res.once('close')` (interrupted)
3. Calculates duration, builds log line with colors/messages
4. Updates per-instance `StatisticsTracker`
5. Calls `next()` exactly once — never blocks the event loop

---

## 🧪 Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch
```

Tests cover:
- Middleware initialization
- GET/POST/PUT/DELETE logging
- All status code categories (2xx, 3xx, 4xx, 5xx)
- Response time calculation
- Funny messages & color configuration
- Custom logger function
- Slow request detection
- Statistics tracking (per-instance & global)
- Interrupted connections (499)
- Duplicate logging prevention
- Native HTTP integration
- Invalid configuration handling
- Logging failure isolation
- Sensitive parameter redaction
- Startup health check execution
- Health check validation and safety
- Debugging suggestions
- Config-based and programmatic health checks

---

## 📋 Limitations

- **In-memory only** — stats reset on restart (no DB, no external deps)
- **Single process** — not shared across workers (use Redis for that)
- **No request body logging** — by design (security: no passwords/tokens)
- **CommonJS only** — ESM support planned for v2

---

## 🤝 Contributing

PRs welcome! Please:
1. Run `npm test` before committing
2. Keep it lightweight (zero deps)
3. Maintain the desi personality 🥳

---

## 📄 License

**MIT** — Free for personal and commercial use.

---

## 🙏 Credits

Built with ❤️ for the Node.js community by a B.Tech student who believes logging should make you smile.

**log-bhai** — *Bhai, logs dekh ke hasna bhi seekho!* 🥳