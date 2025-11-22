// src/server.js
const http = require('http');
const cfg = require('./config');
const logger = require('./config/logger');
const redis = require('./config/redis');
const app = require('./app');

const port = cfg.PORT || 3000;
const server = http.createServer(app);

server.listen(port, () => logger.info(`Server listening on ${port}`));

// graceful shutdown
const shutdown = async () => {
  logger.info('Shutdown initiated');
  server.close(async () => {
    logger.info('HTTP server closed');
    if (redis) await redis.quit();
    process.exit(0);
  });
  setTimeout(() => {
    logger.error('Force exit after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
