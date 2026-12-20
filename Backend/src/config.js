import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function resolveDbPath(value) {
  if (!value) return path.join(rootDir, 'data', 'autolead.db');
  return path.isAbsolute(value) ? value : path.resolve(rootDir, value);
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  dbPath: resolveDbPath(process.env.DB_PATH),
  apiKey: process.env.API_KEY || '',
  corsOrigins: (process.env.CORS_ORIGIN || '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
