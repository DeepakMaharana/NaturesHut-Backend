// src/config/index.js
const path = require('path');
const fs = require('fs');
const { z } = require('zod');
require('dotenv').config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development','production','test']).default('development'),
  PORT: z.coerce.number().default(3000),
  JWT_SECRET: z.string().min(32),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().optional(),
  CORS_ORIGINS: z.string().optional(), // comma separated
  AWS_REGION: z.string().optional(),
  AWS_S3_BUCKET: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  RATE_LIMIT_MAX: z.coerce.number().default(100)
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid env:', parsed.error.format());
  process.exit(1);
}

const cfg = parsed.data;

const ensureLogs = () => {
  const p = path.join(__dirname, '..', '..', 'logs');
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
};
ensureLogs();

module.exports = Object.freeze(cfg);
