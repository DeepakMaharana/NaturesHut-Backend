// src/middleware/rateLimit.middleware.js
const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const redisClient = require('../config/redis');
const cfg = require('../config');

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: cfg.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  store: redisClient ? new RedisStore({ sendCommand: (...args) => redisClient.call(...args) }) : undefined
});

module.exports = limiter;
