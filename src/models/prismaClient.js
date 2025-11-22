// src/models/prismaClient.js
const { PrismaClient } = require('@prisma/client');
const logger = require('../config/logger');

const prisma = new PrismaClient({
  log: ['query','info','warn','error']
});

prisma.$on('error', (e) => logger.error('Prisma error', e));
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

module.exports = prisma;
