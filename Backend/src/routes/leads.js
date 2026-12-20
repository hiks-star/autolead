import { Router } from 'express';
import { db } from '../db.js';
import { requireApiKey } from '../middleware.js';

export const leadsRouter = Router();

// GET /api/leads — список заявок (защищено API-ключом)
leadsRouter.get('/', requireApiKey, (req, res) => {
  const leads = db.prepare(`
    SELECT l.*, b.name || ' ' || c.model AS car
    FROM leads l
    LEFT JOIN cars c ON c.id = l.car_id
    LEFT JOIN brands b ON b.id = c.brand_id
    ORDER BY l.id DESC
  `).all();
  res.json({ count: leads.length, items: leads });
});

// POST /api/leads — создание заявки с сайта (публичный)
leadsRouter.post('/', (req, res) => {
  const { name, phone, message = null, car_id = null } = req.body ?? {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Bad Request', message: 'Поле "name" обязательно' });
  }
  if (!phone || typeof phone !== 'string' || !phone.trim()) {
    return res.status(400).json({ error: 'Bad Request', message: 'Поле "phone" обязательно' });
  }
  if (car_id !== null && car_id !== undefined) {
    const carExists = db.prepare('SELECT id FROM cars WHERE id = ?').get(Number(car_id));
    if (!carExists) {
      return res.status(400).json({ error: 'Bad Request', message: `Автомобиль с car_id=${car_id} не существует` });
    }
  }

  const result = db.prepare(`
    INSERT INTO leads (name, phone, message, car_id)
    VALUES (?, ?, ?, ?)
  `).run(name.trim(), phone.trim(), message, car_id ?? null);

  const created = db.prepare('SELECT * FROM leads WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).location(`/api/leads/${created.id}`).json(created);
});

// DELETE /api/leads/:id — удаление заявки (защищено API-ключом)
leadsRouter.delete('/:id', requireApiKey, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Bad Request', message: 'ID должен быть положительным целым числом' });
  }
  const result = db.prepare('DELETE FROM leads WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Not Found', message: 'Заявка не найдена' });
  }
  res.status(204).end();
});
