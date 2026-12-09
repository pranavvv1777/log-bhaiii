/**
 * Example: Native Node.js HTTP integration (no Express!)
 * Run with: npm run example:native
 */

const { createLoggedServer } = require('../src/index');

// Request handler - pure Node.js style
function requestHandler(req, res) {
  // Set CORS headers for easy testing
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle OPTIONS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // Route handling
  if (req.url === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      message: 'Welcome to log-bhai native! 🥳',
      note: 'No Express required!'
    }));
  }

  if (req.url === '/users' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify([
      { id: 1, name: 'Amit' },
      { id: 2, name: 'Sneha' },
    ]));
  }

  if (req.url === '/users' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => body += chunk);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 3, name: data.name || 'New User', created: true }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  if (req.url === '/slow' && req.method === 'GET') {
    // Simulate slow processing
    setTimeout(() => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Slow response ready! 🐌' }));
    }, 600);
    return;
  }

  if (req.url === '/error' && req.method === 'GET') {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Server crashed! 💀' }));
  }

  // Test sensitive param redaction
  if (req.url.startsWith('/login') && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ message: 'Login page - check logs for redacted params!' }));
  }

  if (req.url === '/stats' && req.method === 'GET') {
    // Use the statistics from the returned object
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(requestHandler.statistics.getStats()));
  }

  if (req.url === '/summary' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end(requestHandler.statistics.getSummary({ funny: true, colorize: false }));
  }

  // 404 for everything else
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Bhai, ye endpoint toh mila hi nahi! 💀' }));
}

// Create logged server with options
const { server, statistics } = createLoggedServer(requestHandler, {
  color: true,
  funny: true,
  timestamp: true,
  slowThreshold: 200,
  redactParams: true,
  logger: console.log,
});

// Attach statistics to handler for access in routes
requestHandler.statistics = statistics;

const PORT = process.env.PORT || 4000;

server.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════╗
║     🚀 log-bhai Native HTTP Server           ║
╠═══════════════════════════════════════════════╣
║  Server running at http://localhost:${PORT}    ║
║                                              ║
║  Pure Node.js - No Express!                  ║
║                                              ║
║  Try these endpoints:                        ║
║  • GET  /                                    ║
║  • GET  /users                               ║
║  • POST /users (with JSON body)              ║
║  • GET  /slow (triggers warning)             ║
║  • GET  /error (500)                         ║
║  • GET  /login?password=secret&token=abc (redaction demo)
║  • GET  /stats (JSON stats)                  ║
║  • GET  /summary (formatted summary)         ║
║                                              ║
║  Press Ctrl+C to stop                        ║
╚═══════════════════════════════════════════════╝
  `);
});

// Print summary on graceful shutdown
process.on('SIGINT', () => {
  console.log('\n' + statistics.getSummary({ funny: true, colorize: true }));
  process.exit(0);
});