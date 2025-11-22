// src/middleware/auth.middleware.js
const jwt = require('jsonwebtoken');
const cfg = require('../config');

function auth(requiredRoles = []) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ message: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
      const payload = jwt.verify(token, cfg.JWT_SECRET);
      req.user = payload; // payload contains id, role...
      if (requiredRoles.length && !requiredRoles.includes(payload.role)) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = auth;
