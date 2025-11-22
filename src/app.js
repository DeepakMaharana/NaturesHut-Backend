// src/app.js
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');

const cfg = require('./config');
const logger = require('./config/logger');
const limiter = require('./middleware/rateLimit.middleware');
const errorHandler = require('./middleware/error.middleware');

const routes = require('./routes');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1); // set if behind proxy/load balancer

// security & perf
app.use(helmet());
app.use(compression());

// CORS - whitelist
const allowed = (process.env.CORS_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowed.length === 0 || allowed.includes(origin)) return cb(null, true);
    cb(new Error('CORS not allowed'));
  },
  credentials: true
}));

// logging
app.use(morgan('combined', { stream: { write: msg => logger.info(msg.trim()) }}));
if (cfg.NODE_ENV !== 'production') app.use(morgan('dev'));

// limiters + parsers
app.use(limiter);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));

// static uploads (dev only)
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), {
  maxAge: '1d'
}));

// mount routes
app.use('/api', routes);

// health
app.get('/health', (req, res) => res.status(200).json({ ok: true }));

// 404
app.use((req, res) => res.status(404).json({ message: 'Not found' }));

// errors
app.use(errorHandler);

module.exports = app;
