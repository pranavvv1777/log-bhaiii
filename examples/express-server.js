/**
 * Example: Express.js integration with Startup Scan
 * Run with: npm run example:express
 */

const express = require('express');
const logBhai = require('../src/index');

const app = express();

// Create middleware with startup scan enabled
const mw = logBhai({
  color: true,
  funny: true,
  timestamp: true,
  slowThreshold: 200,
  redactParams: true,
  startupScan: true,
  logger: console.log,
});

app.use(mw);

// Parse JSON bodies
app.use(express.json());

// Routes - defined BEFORE health checks are registered
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to log-bhai! 🥳', version: logBhai.version });
});

app.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});

app.get('/users', (req, res) => {
  res.json([
    { id: 1, name: 'Rahul' },
    { id: 2, name: 'Priya' },
  ]);
});

app.post('/users', (req, res) => {
  // Simulate some processing time
  setTimeout(() => {
    res.status(201).json({ id: 3, name: req.body.name || 'New User', created: true });
  }, 100);
});

app.get('/slow', (req, res) => {
  // This will trigger slow request warning (>200ms)
  setTimeout(() => {
    res.json({ message: 'Finally done! 🐌' });
  }, 500);
});

app.get('/error', (req, res) => {
  res.status(500).json({ error: 'Server ki tabiyat kharab hai! 💀' });
});

app.get('/not-found', (req, res) => {
  res.status(404).json({ error: 'Bhai, ye endpoint toh mila hi nahi! 💀' });
});

// Test sensitive param redaction
app.get('/login', (req, res) => {
  res.json({ message: 'Login page - check logs for redacted params!' });
});

// Expose statistics via endpoint (per-instance)
app.get('/stats', (req, res) => {
  res.json(mw.statistics.getStats());
});

app.get('/summary', (req, res) => {
  // Show formatted summary
  res.set('Content-Type', 'text/plain');
  res.send(mw.statistics.getSummary({ funny: true, colorize: false }));
});

// 404 handler (will be logged by log-bhai)
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('[Error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

// NOW register health checks - AFTER all routes are defined
mw.registerCheck({ endpoint: '/', expectedStatus: 200 });
mw.registerCheck({ endpoint: '/health', expectedStatus: 200 });
mw.registerCheck({ endpoint: '/users', expectedStatus: 200 });
mw.registerCheck({ endpoint: '/slow', expectedStatus: 200 });
mw.registerCheck({ endpoint: '/error', expectedStatus: 200 }); // Will fail (500)
mw.registerCheck({ endpoint: '/not-found', expectedStatus: 200 }); // Will fail (404)

// Alternative: Config-based health checks (define before routes)
// const mw = logBhai({
//   color: true,
//   funny: true,
//   startupScan: true,
//   healthChecks: [
//     { endpoint: '/', expectedStatus: 200 },
//     { endpoint: '/health', expectedStatus: 200 },
//     { endpoint: '/users', expectedStatus: 200 },
//   ]
// });

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║     🚀 log-bhai Express Server         ║
╠══════════════════════════════════════════╣
║  Server running at http://localhost:${PORT}  ║
║                                        ║
║  Try these endpoints:                  ║
║  • GET  /                              ║
║  • GET  /health                        ║
║  • GET  /users                         ║
║  • POST /users (with JSON body)        ║
║  • GET  /slow (triggers warning)       ║
║  • GET  /error (500)                   ║
║  • GET  /not-found (404)               ║
║  • GET  /login?password=secret&token=abc (redaction demo)
║  • GET  /stats (JSON stats)            ║
║  • GET  /summary (formatted summary)   ║
║                                        ║
║  Press Ctrl+C to stop                  ║
╚══════════════════════════════════════════╝
  `);

  // Run startup health checks AFTER server is listening
  console.log('\n🔍 Running startup health checks...\n');
  mw.runStartupChecks(`http://localhost:${PORT}`)
    .then(results => {
      console.log(mw.formatStartupResults(results));
    })
    .catch(err => {
      console.error('Health check error:', err.message);
    });
});

// Print summary on graceful shutdown
process.on('SIGINT', () => {
  console.log('\n' + mw.statistics.getSummary({ funny: true, colorize: true }));
  process.exit(0);
});