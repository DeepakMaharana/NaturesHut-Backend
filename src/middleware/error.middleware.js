// src/middleware/error.middleware.js
const logger = require('../config/logger');

module.exports = (err, req, res, next) => {
  logger.error({ message: err.message, stack: err.stack, path: req.path, body: req.body });
  const status = err.status || 500;
  const safeMessage = process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message;
  res.status(status).json({ message: safeMessage });
};
