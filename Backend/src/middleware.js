import { config } from './config.js';

/**
 * Проверка секретного ключа для операций изменения данных.
 * Ключ передаётся в заголовке: X-API-Key: <key> или Authorization: Bearer <key>.
 * Если API_KEY не задан в .env — проверка отключена.
 */
export function requireApiKey(req, res, next) {
  if (!config.apiKey) return next();

  const headerKey = req.get('X-API-Key');
  const auth = req.get('Authorization') || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const provided = headerKey || bearer;

  if (provided !== config.apiKey) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Неверный или отсутствующий API-ключ (заголовок X-API-Key)',
    });
  }
  next();
}

/** Единый обработчик ошибок Express */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  // Нарушение ограничений SQLite (UNIQUE, FOREIGN KEY, CHECK)
  if (err && typeof err.message === 'string' && /SQLITE_CONSTRAINT/i.test(err.message)) {
    return res.status(409).json({ error: 'Conflict', message: err.message });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Bad Request', message: 'Некорректный JSON в теле запроса' });
  }

  console.error(err);
  res.status(500).json({ error: 'Internal Server Error', message: 'Внутренняя ошибка сервера' });
}
