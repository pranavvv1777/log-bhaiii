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

app.use(logBhai()); // That's it!

app.get('/users', (req, res) => {
  res.json([{ name: 'Rahul' }, { name: 'Priya' }]);
});

app.listen(3000, () => console.log('Server running on port 3000'));
```

### Native Node.js (No Express!)

```javascript
const { createLoggedServer } = require('log-bhai');

const server = createLoggedServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Hello Bhai! 🥳' }));
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(3000, () => console.log('Server running on port 3000'));
```

---

## ⚙️ Configuration

```javascript
app.use(logBhai({
  color: true,           // Enable ANSI colors
  funny: true,           // Enable funny messages
  timestamp: true,       // Show ISO timestamp
  slowThreshold: 500,    // Warn if request > 500ms
  showSummary: false,    // Don't auto-print summary
  logger: console.log,   // Custom logger function
}));
```

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `color` | `boolean` | `true` | Colorize output |
| `funny` | `boolean` | `true` | Show funny messages |
| `timestamp` | `boolean` | `true` | Prefix with ISO timestamp |
| `slowThreshold` | `number` | `500` | Ms before slow warning |
| `showSummary` | `boolean` | `false` | (Reserved) |
| `logger` | `function` | `console.log` | Custom log function |

---

## 📊 Statistics API

```javascript
const logBhai = require('log-bhai');

// Get raw stats object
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

// Get formatted summary (great for CLI dashboards)
console.log(logBhai.statistics.getSummary({ funny: true, colorize: true }));

// Reset stats (e.g., for testing)
logBhai.statistics.reset();
```

---

## 🎨 Sample Output

### Colorful Terminal (Default)

```
[2024-01-15T10:30:45.123Z] GET    /api/users     200    15ms    Wah bhai, request successful! 🥳
[2024-01-15T10:30:46.456Z] POST   /api/users     201    45ms    Bhai ne naya resource bana diya! 🚀
[2024-01-15T10:30:47.789Z] GET    /api/ghost     404    8ms     Bhai, ye endpoint toh mila hi nahi! 💀
[2024-01-15T10:30:48.012Z] GET    /api/slow      200    1200ms  🐌 Oye bhai! This request took 1200ms. Kuch toh optimize kar!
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
```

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
│   └── native-http.js   # Native HTTP wrapper
├── test/                # Node.js built-in test runner
├── examples/            # Runnable examples
└── package.json
```

### How It Works

1. **Middleware** captures `req` and starts `process.hrtime.bigint()`
2. Listens to `res.on('finish')` (normal) and `res.on('close')` (interrupted)
3. Calculates duration, builds log line with colors/messages
4. Updates singleton `StatisticsTracker`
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
- Statistics tracking
- Interrupted connections (499)
- Duplicate logging prevention
- Native HTTP integration
- Invalid configuration handling
- Logging failure isolation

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