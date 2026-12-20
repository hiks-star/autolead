import { Router } from 'express';
import { db } from '../db.js';
import { requireApiKey } from '../middleware.js';

export const carsRouter = Router();

const carSelect = `
  SELECT
    c.id, c.brand_id, b.name AS brand, b.slug AS brand_slug,
    c.model, c.year, c.price, c.mileage, c.body_type,
    c.fuel_type, c.transmission, c.color, c.image_url,
    c.description, c.created_at
  FROM cars c
  JOIN brands b ON b.id = c.brand_id
`;

function parsePositiveInt(value, field, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    return { error: `Поле "${field}" должно быть целым числом от ${min} до ${max}` };
  }
  return { value: n };
}

// GET /api/cars — список всех автомобилей (фильтры: ?brand=bmw&search=bmw&limit=&offset=)
carsRouter.get('/', (req, res) => {
  const { brand, search } = req.query;
  const where = [];
  const params = [];

  if (brand) {
    where.push('b.slug = ?');
    params.push(String(brand).toLowerCase());
  }
  if (search) {
    where.push('(b.name LIKE ? OR c.model LIKE ?)');
    const q = `%${search}%`;
    params.push(q, q);
  }

  const limit = Math.min(Number(req.query.limit) || 100, 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);

  const sql = `${carSelect}
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY c.id
    LIMIT ? OFFSET ?`;
  const cars = db.prepare(sql).all(...params, limit, offset);

  res.json({ count: cars.length, items: cars });
});

// GET /api/cars/:id — автомобиль по ID
carsRouter.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Bad Request', message: 'ID должен быть положительным целым числом' });
  }
  const car = db.prepare(`${carSelect} WHERE c.id = ?`).get(id);
  if (!car) return res.status(404).json({ error: 'Not Found', message: 'Автомобиль не найден' });
  res.json(car);
});

// POST /api/cars — создание нового автомобиля
carsRouter.post('/', requireApiKey, (req, res) => {
  const {
    brand_id, model, year, price,
    mileage = 0, body_type, fuel_type = 'Бензин',
    transmission = 'Автомат', color = null, image_url = null, description = null,
  } = req.body ?? {};

  const brandId = parsePositiveInt(brand_id, 'brand_id');
  if (brandId.error) return res.status(400).json({ error: 'Bad Request', message: brandId.error });

  const yearNum = parsePositiveInt(year, 'year', { min: 1950, max: 2100 });
  if (yearNum.error) return res.status(400).json({ error: 'Bad Request', message: yearNum.error });

  const priceNum = parsePositiveInt(price, 'price', { min: 1 });
  if (priceNum.error) return res.status(400).json({ error: 'Bad Request', message: priceNum.error });

  const mileageNum = parsePositiveInt(mileage, 'mileage', { min: 0 });
  if (mileageNum.error) return res.status(400).json({ error: 'Bad Request', message: mileageNum.error });

  if (!model || typeof model !== 'string' || !model.trim()) {
    return res.status(400).json({ error: 'Bad Request', message: 'Поле "model" обязательно' });
  }
  if (!body_type || typeof body_type !== 'string' || !body_type.trim()) {
    return res.status(400).json({ error: 'Bad Request', message: 'Поле "body_type" обязательно' });
  }

  const brandExists = db.prepare('SELECT id FROM brands WHERE id = ?').get(brandId.value);
  if (!brandExists) {
    return res.status(400).json({ error: 'Bad Request', message: `Марка с brand_id=${brandId.value} не существует` });
  }

  const result = db.prepare(`
    INSERT INTO cars (brand_id, model, year, price, mileage, body_type, fuel_type, transmission, color, image_url, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    brandId.value, model.trim(), yearNum.value, priceNum.value, mileageNum.value,
    body_type.trim(), fuel_type, transmission, color, image_url, description,
  );

  const created = db.prepare(`${carSelect} WHERE c.id = ?`).get(Number(result.lastInsertRowid));
  res.status(201).location(`/api/cars/${created.id}`).json(created);
});

// PATCH /api/cars/:id — частичное обновление (дополнительно)
carsRouter.patch('/:id', requireApiKey, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Bad Request', message: 'ID должен быть положительным целым числом' });
  }
  const existing = db.prepare('SELECT * FROM cars WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Not Found', message: 'Автомобиль не найден' });

  const allowed = ['brand_id', 'model', 'year', 'price', 'mileage', 'body_type', 'fuel_type', 'transmission', 'color', 'image_url', 'description'];
  const updates = {};
  for (const key of allowed) {
    if (key in (req.body ?? {})) updates[key] = req.body[key];
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: 'Bad Request', message: 'Нет полей для обновления' });
  }

  const fields = Object.keys(updates).map((k) => `${k} = ?`).join(', ');
  db.prepare(`UPDATE cars SET ${fields} WHERE id = ?`).run(...Object.values(updates), id);

  const updated = db.prepare(`${carSelect} WHERE c.id = ?`).get(id);
  res.json(updated);
});

// DELETE /api/cars/:id — удаление автомобиля
carsRouter.delete('/:id', requireApiKey, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Bad Request', message: 'ID должен быть положительным целым числом' });
  }
  const result = db.prepare('DELETE FROM cars WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Not Found', message: 'Автомобиль не найден' });
  }
  res.status(204).end();
});
