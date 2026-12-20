import { Router } from 'express';
import { db } from '../db.js';

export const brandsRouter = Router();

// GET /api/brands — список всех марок
brandsRouter.get('/', (req, res) => {
  const brands = db.prepare('SELECT * FROM brands ORDER BY name').all();
  res.json(brands);
});
