// src/config/redis.js
const Redis = require('ioredis');
const cfg = require('./index');

let redisClient = null;
if (cfg.REDIS_URL) {
  redisClient = new Redis(cfg.REDIS_URL, { lazyConnect: true });
  // handle errors
  redisClient.on('error', (e) => console.error('Redis error', e));
}
module.exports = redisClient;
