/*
 * Настройки клиентской части AutoLead.
 * API_BASE — адрес REST API.
 *
 * Локальная разработка:
 *   - сайт открыт на http://localhost:3000 (Express раздаёт статику) -> тот же origin;
 *   - сайт открыт на http://localhost:5500 / 127.0.0.1 / file:// -> http://localhost:3000.
 * Продакшен:
 *   - если PRODUCTION_API_BASE пустой — используется тот же домен (Express раздаёт сайт и API);
 *   - если фронтенд и бэкенд задеплоены отдельно (например, GitHub Pages + Render),
 *     укажите публичный адрес API в PRODUCTION_API_BASE.
 *
 * Адрес можно переопределить без правки файла:
 *   - query-параметром ?api=https://example.com
 *   - или localStorage.setItem('autolead_api_base', 'https://example.com')
 */
window.AUTOLEAD_CONFIG = (() => {
    const PRODUCTION_API_BASE = 'https://autolead-api-m35m.onrender.com';

    const params = new URLSearchParams(window.location.search);
    const override = params.get('api') || localStorage.getItem('autolead_api_base');

    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname)
        || window.location.protocol === 'file:';

    let apiBase;
    if (override) {
        apiBase = override;
    } else if (isLocal && window.location.port !== '3000') {
        apiBase = 'http://localhost:3000';
    } else if (window.location.port === '3000') {
        apiBase = window.location.origin;
    } else if (PRODUCTION_API_BASE) {
        apiBase = PRODUCTION_API_BASE;
    } else {
        apiBase = window.location.origin;
    }

    return {
        API_BASE: apiBase.replace(/\/+$/, ''),
        REQUEST_TIMEOUT: 10000,
    };
})();
