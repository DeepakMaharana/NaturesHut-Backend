// src/config/logger.js
const { createLogger, format, transports } = require('winston');
const path = require('path');
const cfg = require('./index');

const logger = createLogger({
  level: cfg.NODE_ENV === 'production' ? 'info' : 'debug',
  format: format.combine(
    format.timestamp(),
    format.errors({ stack: true }),
    format.splat(),
    format.json()
  ),
  transports: [
    new transports.File({ filename: path.join(__dirname, '..','..','logs','error.log'), level: 'error' }),
    new transports.File({ filename: path.join(__dirname,'..','..','logs','combined.log') }),
  ],
});

if (cfg.NODE_ENV !== 'production') {
  logger.add(new transports.Console({ format: format.simple() }));
}

module.exports = logger;
