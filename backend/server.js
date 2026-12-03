const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const db = require('./db');
const { seedIfEmpty } = require('./scripts/seed');
const matchesRouter = require('./routes/matches');
const streamsRouter = require('./routes/streams');
const newsRouter = require('./routes/news');
const { teamsRouter, playersRouter } = require('./routes/teamsPlayers');
const analyticsRouter = require('./routes/analytics');
const metaRouter = require('./routes/meta');

async function createAppServer() {
  const dbInfo = await db.initDatabase();
  await seedIfEmpty(false);

  const app = express();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: process.env.CORS_ORIGIN || '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE']
    }
  });

  app.set('io', io);

  app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
  app.use(express.json({ limit: '4mb' }));

  io.on('connection', (socket) => {
    socket.on('join_match', (matchId) => {
      if (matchId) socket.join(`match_${matchId}`);
    });
    socket.on('leave_match', (matchId) => {
      if (matchId) socket.leave(`match_${matchId}`);
    });
  });

  // API routes
  app.use('/api/matches', matchesRouter);
  app.use('/api/streams', streamsRouter);
  app.use('/api/news', newsRouter);
  app.use('/api/teams', teamsRouter);
  app.use('/api/players', playersRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/meta', metaRouter);

  // Serve built React frontend when available (used by offline desktop & production)
  const distDir = path.resolve(__dirname, '..', 'frontend', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/|\/socket\.io\/).*/, (req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Centralized error handler
  app.use((err, req, res, next) => {
    const status = err.statusCode || 500;
    console.error('[CricPulse API Error]', err.message);
    res.status(status).json({ error: err.message || 'Internal Server Error' });
  });

  return { app, server, io, dbInfo };
}

async function startServer(customPort = null) {
  const { app, server, io, dbInfo } = await createAppServer();
  const port = customPort !== null ? Number(customPort) : Number(process.env.PORT || 5000);

  await new Promise((resolve) => {
    server.listen(port, '127.0.0.1', resolve);
  });

  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  console.log(`CricPulse backend listening on http://127.0.0.1:${actualPort} (${dbInfo.client}: ${dbInfo.location})`);

  return {
    app,
    server,
    io,
    port: actualPort,
    dbInfo,
    stop: async () => {
      await new Promise((resolve) => server.close(resolve));
      await db.closeDatabase();
    }
  };
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start CricPulse backend:', err);
    process.exit(1);
  });
}

module.exports = { createAppServer, startServer };
