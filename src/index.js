import express from 'express';
import botHandler from './bot/botHandler.js';
import pool from './db/db.js';
import redis from './db/redis.js';

const app = express();
const PORT = process.env.PORT || 3000;
const startTime = Date.now();

app.use(express.json());

// Health check
app.get('/health', async (req, res) => {
  const health = {
    status: 'ok',
    uptime: Math.floor((Date.now() - startTime) / 1000),
    db: 'unknown',
    redis: 'unknown'
  };

  try {
    await pool.query('SELECT 1');
    health.db = 'ok';
  } catch (error) {
    health.db = 'error';
    health.status = 'degraded';
  }

  try {
    await redis.ping();
    health.redis = 'ok';
  } catch (error) {
    health.redis = 'error';
    health.status = 'degraded';
  }

  res.json(health);
});

app.use('/', botHandler);

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  server.close(() => {
    console.log('Server closed');
    pool.end();
    redis.quit();
    process.exit(0);
  });
});

