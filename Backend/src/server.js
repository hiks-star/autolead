import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { db, closeDb } from './db.js';
import { brandsRouter } from './routes/brands.js';
import { carsRouter } from './routes/cars.js';
import { leadsRouter } from './routes/leads.js';
import { errorHandler } from './middleware.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// ---------- CORS ----------
const allowed = config.corsOrigins;
const allowAll = allowed.includes('*');

app.use(cors({
  origin(origin, callback) {
    // Запросы без Origin (curl, Postman) и с origin "null" (локальные файлы)
    if (!origin || allowAll || allowed.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} не разрешён политикой CORS`));
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  credentials: false,
  maxAge: 86400,
}));

// Если Origin не разрешён — отвечаем 403 вместо 500
app.use((err, req, res, next) => {
  if (err && /политикой CORS/.test(err.message)) {
    return res.status(403).json({ error: 'Forbidden', message: err.message });
  }
  next(err);
});

// ---------- Маршруты API ----------
app.get('/api', (req, res) => {
  res.json({
    name: 'AutoLead REST API',
    version: '1.0.0',
    endpoints: {
      health: 'GET /api/health',
      brands: 'GET /api/brands',
      cars: 'GET /api/cars, GET /api/cars/:id, POST /api/cars, PATCH /api/cars/:id, DELETE /api/cars/:id',
      leads: 'GET /api/leads, POST /api/leads, DELETE /api/leads/:id',
    },
  });
});

app.get('/api/health', (req, res) => {
  const cars = db.prepare('SELECT COUNT(*) AS count FROM cars').get().count;
  const brands = db.prepare('SELECT COUNT(*) AS count FROM brands').get().count;
  res.json({ status: 'ok', db: 'connected', cars, brands, timestamp: new Date().toISOString() });
});

app.use('/api/brands', brandsRouter);
app.use('/api/cars', carsRouter);
app.use('/api/leads', leadsRouter);

// ---------- Статика: сайт AutoLead (если папка доступна) ----------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteDir = process.env.SITE_DIR
  ? path.resolve(process.env.SITE_DIR)
  : path.resolve(__dirname, '..', '..', 'Сайт');

if (fs.existsSync(siteDir)) {
  app.use(express.static(siteDir, { extensions: ['html'] }));
}

app.use((req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'Not Found', message: `Маршрут ${req.method} ${req.originalUrl} не найден` });
  }
  res.status(404).type('text/plain; charset=utf-8').send('404 — страница не найдена');
});

app.use(errorHandler);

const server = app.listen(config.port, config.host, () => {
  console.log(`AutoLead API запущен: http://localhost:${config.port}`);
  console.log(`Окружение: ${config.nodeEnv} | БД: ${config.dbPath}`);
  console.log(`CORS: ${config.corsOrigins.join(', ')}`);
});

function shutdown(signal) {
  console.log(`\n${signal}: остановка сервера...`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export { app, server };
