/**
 * Example: Express.js integration
 * Run with: npm run example:express
 */

const express = require('express');
const logBhai = require('../src/index');

const app = express();

// Use log-bhai middleware with all options
app.use(logBhai({
  color: true,
  funny: true,
  timestamp: true,
  slowThreshold: 200, // Low threshold for demo
  showSummary: false, // We'll call it manually
  logger: console.log,
}));

// Parse JSON bodies
app.use(express.json());

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to log-bhai! 🥳', version: logBhai.version });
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

app.get('/stats', (req, res) => {
  // Expose statistics via endpoint
  res.json(logBhai.statistics.getStats());
});

app.get('/summary', (req, res) => {
  // Show formatted summary
  res.set('Content-Type', 'text/plain');
  res.send(logBhai.statistics.getSummary({ funny: true, colorize: false }));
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

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║     🚀 log-bhai Express Server         ║
╠══════════════════════════════════════════╣
║  Server running at http://localhost:${PORT}  ║
║                                        ║
║  Try these endpoints:                  ║
║  • GET  /                              ║
║  • GET  /users                         ║
║  • POST /users (with JSON body)        ║
║  • GET  /slow (triggers warning)       ║
║  • GET  /error (500)                   ║
║  • GET  /not-found (404)               ║
║  • GET  /stats (JSON stats)            ║
║  • GET  /summary (formatted summary)   ║
║                                        ║
║  Press Ctrl+C to stop                  ║
╚══════════════════════════════════════════╝
  `);
});

// Print summary on graceful shutdown
process.on('SIGINT', () => {
  console.log('\n' + logBhai.statistics.getSummary({ funny: true, colorize: true }));
  process.exit(0);
});