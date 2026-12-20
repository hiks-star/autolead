/* =========================================================
   AutoLead — клиентская логика (Лабораторная работа №4)
   Fetch API + async/await, динамическая отрисовка, формы,
   лоадеры, уведомления об ошибках.
   ========================================================= */
(() => {
    'use strict';

    const API_BASE = (window.AUTOLEAD_CONFIG && window.AUTOLEAD_CONFIG.API_BASE) || 'http://localhost:3000';
    const REQUEST_TIMEOUT = (window.AUTOLEAD_CONFIG && window.AUTOLEAD_CONFIG.REQUEST_TIMEOUT) || 10000;

    /* -----------------------------------------------------
       0. УТИЛИТЫ
       ----------------------------------------------------- */
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    const escapeHtml = (value) => String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');

    const formatPrice = (value) => `${new Intl.NumberFormat('ru-RU').format(Number(value) || 0)} \u20BD`;
    const formatMileage = (value) => `${new Intl.NumberFormat('ru-RU').format(Number(value) || 0)} км`;

    /* -----------------------------------------------------
       1. УВЕДОМЛЕНИЯ (TOAST)
       ----------------------------------------------------- */
    let toastContainer = null;

    function getToastContainer() {
        if (!toastContainer) {
            toastContainer = $('#toast-container');
            if (!toastContainer) {
                toastContainer = document.createElement('div');
                toastContainer.id = 'toast-container';
                toastContainer.className = 'toast-container';
                toastContainer.setAttribute('aria-live', 'polite');
                toastContainer.setAttribute('aria-atomic', 'false');
                document.body.appendChild(toastContainer);
            }
        }
        return toastContainer;
    }

    function showToast(message, type = 'info', title = '') {
        const container = getToastContainer();
        const icons = { success: '✔', error: '✖', warning: '⚠', info: 'ℹ' };
        const titles = { success: 'Готово', error: 'Ошибка', warning: 'Внимание', info: 'Информация' };

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
        toast.innerHTML = `
            <span class="toast-icon" aria-hidden="true">${icons[type] || icons.info}</span>
            <div class="toast-content">
                <strong class="toast-title">${escapeHtml(title || titles[type] || titles.info)}</strong>
                <p class="toast-message">${escapeHtml(message)}</p>
            </div>
            <button class="toast-close" type="button" aria-label="Закрыть уведомление">&times;</button>
        `;

        const remove = () => {
            toast.classList.add('toast-hide');
            setTimeout(() => toast.remove(), 250);
        };

        $('.toast-close', toast).addEventListener('click', remove);
        container.appendChild(toast);

        // Появление с анимацией
        requestAnimationFrame(() => toast.classList.add('toast-show'));

        // Автозакрытие
        setTimeout(remove, type === 'error' ? 7000 : 4500);
    }

    /* -----------------------------------------------------
       2. API-КЛИЕНТ (Fetch + async/await + try/catch)
       ----------------------------------------------------- */
    async function apiRequest(path, options = {}) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), options.timeout || REQUEST_TIMEOUT);

        try {
            const response = await fetch(`${API_BASE}${path}`, {
                headers: {
                    Accept: 'application/json',
                    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
                    ...(options.headers || {}),
                },
                method: options.method || 'GET',
                body: options.body ? JSON.stringify(options.body) : undefined,
                signal: controller.signal,
            });

            let data = null;
            if (response.status !== 204) {
                const contentType = response.headers.get('content-type') || '';
                if (contentType.includes('application/json')) {
                    data = await response.json().catch(() => null);
                } else {
                    data = await response.text().catch(() => '');
                }
            }

            if (!response.ok) {
                const message = (data && typeof data === 'object' && (data.message || data.error))
                    || `Сервер вернул ошибку ${response.status}`;
                const error = new Error(message);
                error.status = response.status;
                error.data = data;
                throw error;
            }

            return data;
        } catch (error) {
            if (error.name === 'AbortError') {
                const timeoutError = new Error('Сервер не ответил вовремя. Проверьте соединение и попробуйте снова.');
                timeoutError.isNetwork = true;
                throw timeoutError;
            }
            if (error && error.name === 'TypeError') {
                const networkError = new Error('Нет соединения с сервером. Проверьте подключение к интернету и попробуйте снова.');
                networkError.isNetwork = true;
                throw networkError;
            }
            if (error && error.name === 'SyntaxError') {
                const parseError = new Error('Сервер вернул некорректный ответ. Попробуйте позже.');
                parseError.isNetwork = true;
                throw parseError;
            }
            throw error;
        } finally {
            clearTimeout(timer);
        }
    }

    /* -----------------------------------------------------
       3. ЛОАДЕРЫ И СОСТОЯНИЯ
       ----------------------------------------------------- */
    const loaderMarkup = (text = 'Загрузка данных...') => `
        <div class="loader" role="status" aria-live="polite">
            <span class="spinner" aria-hidden="true"></span>
            <span class="loader-text">${escapeHtml(text)}</span>
        </div>
    `;

    const errorStateMarkup = (message, retryId = '') => `
        <div class="state-block state-error" role="alert">
            <div class="state-icon" aria-hidden="true">!</div>
            <h3>Не удалось загрузить данные</h3>
            <p>${escapeHtml(message)}</p>
            ${retryId ? `<button type="button" class="btn-primary btn-retry" id="${retryId}">Повторить попытку</button>` : ''}
        </div>
    `;

    const emptyStateMarkup = (message) => `
        <div class="state-block state-empty">
            <div class="state-icon" aria-hidden="true">∅</div>
            <h3>Ничего не найдено</h3>
            <p>${escapeHtml(message)}</p>
        </div>
    `;

    function setButtonLoading(button, isLoading, loadingText = 'Отправка...') {
        if (!button) return;
        if (isLoading) {
            button.dataset.originalText = button.textContent;
            button.disabled = true;
            button.classList.add('is-loading');
            button.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span>${escapeHtml(loadingText)}`;
        } else {
            button.disabled = false;
            button.classList.remove('is-loading');
            button.textContent = button.dataset.originalText || 'Отправить';
        }
    }

    /* -----------------------------------------------------
       4. БУРГЕР-МЕНЮ
       ----------------------------------------------------- */
    function initBurger() {
        const burgerBtn = $('#burger-btn');
        const navMenu = $('#nav-menu');
        if (!burgerBtn || !navMenu) return;

        burgerBtn.addEventListener('click', () => {
            const opened = navMenu.classList.toggle('active');
            burgerBtn.setAttribute('aria-expanded', String(opened));
        });

        $$('.nav-link').forEach((link) => {
            link.addEventListener('click', () => {
                navMenu.classList.remove('active');
                burgerBtn.setAttribute('aria-expanded', 'false');
            });
        });
    }

    /* -----------------------------------------------------
       5. КАРТОЧКА АВТОМОБИЛЯ
       ----------------------------------------------------- */
    const fallbackImage = 'data:image/svg+xml;utf8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="250"><rect width="100%" height="100%" fill="#f5f5f5"/><text x="50%" y="50%" fill="#9e9e9e" font-family="Arial" font-size="18" text-anchor="middle">AutoLead</text></svg>'
    );

    function carCardMarkup(car) {
        const title = `${car.brand} ${car.model}`;
        return `
            <article class="car-card" data-car-id="${car.id}">
                <img src="${escapeHtml(car.image_url || fallbackImage)}"
                     alt="${escapeHtml(title)}"
                     class="card-img"
                     loading="lazy"
                     onerror="this.onerror=null;this.src='${fallbackImage}'">
                <div class="card-info">
                    <h3 class="card-title">${escapeHtml(title)}</h3>
                    <p class="card-meta">${escapeHtml(car.year)} • ${escapeHtml(car.body_type)}</p>
                    <p class="card-price">${formatPrice(car.price)}</p>
                </div>
                <button class="btn-primary open-modal" type="button" data-car-id="${car.id}">Подробнее</button>
            </article>
        `;
    }

    /* -----------------------------------------------------
       6. ГЛАВНАЯ: «НОВИНКИ» ИЗ API
       ----------------------------------------------------- */
    async function loadNovelties() {
        const grid = $('#novelties-grid');
        if (!grid) return;

        grid.innerHTML = loaderMarkup('Загружаем новинки...');

        try {
            const data = await apiRequest('/api/cars?limit=3');
            const cars = Array.isArray(data) ? data : data.items || [];

            if (!cars.length) {
                grid.innerHTML = emptyStateMarkup('В каталоге пока нет автомобилей.');
                return;
            }
            grid.innerHTML = cars.map(carCardMarkup).join('');
        } catch (error) {
            grid.innerHTML = errorStateMarkup(error.message, 'retry-novelties');
            showToast(error.message, 'error');
            const retry = $('#retry-novelties');
            if (retry) retry.addEventListener('click', loadNovelties);
        }
    }

    /* -----------------------------------------------------
       7. КАТАЛОГ: ФИЛЬТРЫ + АВТОМОБИЛИ ИЗ API
       ----------------------------------------------------- */
    const catalogState = { brand: 'all', requestId: 0 };

    function renderFilterButtons(brands) {
        const container = $('#brand-filters');
        if (!container) return;

        const buttons = [
            `<button class="filter-btn active" type="button" data-filter="all">Все марки</button>`,
            ...brands.map((brand) =>
                `<button class="filter-btn" type="button" data-filter="${escapeHtml(brand.slug)}">${escapeHtml(brand.name)}</button>`
            ),
        ];
        container.innerHTML = buttons.join('');
    }

    async function loadBrands() {
        const container = $('#brand-filters');
        if (!container) return;

        try {
            const brands = await apiRequest('/api/brands');
            renderFilterButtons(Array.isArray(brands) ? brands : []);
        } catch (error) {
            // Оставляем только «Все марки», каталог при этом продолжает работать
            renderFilterButtons([]);
            showToast(`Не удалось загрузить список марок: ${error.message}`, 'warning');
        }
    }

    async function loadCatalog() {
        const grid = $('#catalog-grid');
        if (!grid) return;

        const requestId = ++catalogState.requestId;
        grid.classList.add('is-loading-grid');
        grid.innerHTML = loaderMarkup('Загружаем автомобили...');

        const query = catalogState.brand && catalogState.brand !== 'all'
            ? `?brand=${encodeURIComponent(catalogState.brand)}`
            : '';

        try {
            const data = await apiRequest(`/api/cars${query}`);
            if (requestId !== catalogState.requestId) return; // устаревший ответ

            const cars = Array.isArray(data) ? data : data.items || [];
            if (!cars.length) {
                grid.innerHTML = emptyStateMarkup('По выбранной марке автомобилей нет. Попробуйте другой фильтр.');
                return;
            }
            grid.innerHTML = cars.map(carCardMarkup).join('');
        } catch (error) {
            if (requestId !== catalogState.requestId) return;
            grid.innerHTML = errorStateMarkup(error.message, 'retry-catalog');
            showToast(error.message, 'error');
            const retry = $('#retry-catalog');
            if (retry) retry.addEventListener('click', loadCatalog);
        } finally {
            if (requestId === catalogState.requestId) {
                grid.classList.remove('is-loading-grid');
            }
        }
    }

    function initCatalog() {
        const filters = $('#brand-filters');
        if (!filters) return;

        filters.addEventListener('click', (event) => {
            const btn = event.target.closest('.filter-btn');
            if (!btn) return;

            $$('.filter-btn', filters).forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            catalogState.brand = btn.dataset.filter || 'all';
            loadCatalog();
        });

        loadBrands();
        loadCatalog();
    }

    /* -----------------------------------------------------
       8. МОДАЛЬНОЕ ОКНО: ДЕТАЛИ АВТОМОБИЛЯ (GET /api/cars/:id)
       ----------------------------------------------------- */
    const modal = $('#modal');
    const modalBody = $('#modal-body');

    function openModal() {
        if (!modal) return;
        modal.classList.add('active');
        document.body.classList.add('modal-open');
        const closeBtn = $('.close-modal', modal);
        if (closeBtn) closeBtn.focus();
    }

    function closeModal() {
        if (!modal) return;
        modal.classList.remove('active');
        document.body.classList.remove('modal-open');
    }

    function carDetailsMarkup(car) {
        const title = `${car.brand} ${car.model}`;
        const specs = [
            ['Год выпуска', car.year],
            ['Пробег', formatMileage(car.mileage)],
            ['Кузов', car.body_type],
            ['Двигатель', car.fuel_type],
            ['Коробка', car.transmission],
            ['Цвет', car.color || '—'],
        ];

        return `
            <div class="modal-car-view">
                <img class="modal-car-img"
                     src="${escapeHtml(car.image_url || fallbackImage)}"
                     alt="${escapeHtml(title)}"
                     onerror="this.onerror=null;this.src='${fallbackImage}'">
                <h2 id="modal-title">${escapeHtml(title)}</h2>
                <p class="modal-car-price">${formatPrice(car.price)}</p>
                <dl class="car-specs">
                    ${specs.map(([label, value]) => `
                        <div class="car-spec">
                            <dt>${escapeHtml(label)}</dt>
                            <dd>${escapeHtml(value)}</dd>
                        </div>
                    `).join('')}
                </dl>
                ${car.description ? `<p class="modal-car-desc">${escapeHtml(car.description)}</p>` : ''}
                <button type="button" class="btn-primary btn-lead-toggle" data-car-id="${car.id}" data-car-title="${escapeHtml(title)}">
                    Оставить заявку
                </button>
            </div>
        `;
    }

    function leadFormMarkup({ carId = '', carTitle = '', formId = 'modal' } = {}) {
        return `
            <form class="lead-form" data-form="${escapeHtml(formId)}" novalidate>
                <p class="lead-form-title">Оставить заявку${carTitle ? `: <strong>${escapeHtml(carTitle)}</strong>` : ''}</p>
                <input type="hidden" name="car_id" value="${escapeHtml(carId)}">
                <div class="form-group">
                    <label for="${escapeHtml(formId)}-name">Ваше имя *</label>
                    <input id="${escapeHtml(formId)}-name" name="name" type="text" autocomplete="name" placeholder="Иван Иванов" required minlength="2">
                    <span class="error-msg" data-error-for="name"></span>
                </div>
                <div class="form-group">
                    <label for="${escapeHtml(formId)}-phone">Телефон *</label>
                    <input id="${escapeHtml(formId)}-phone" name="phone" type="tel" autocomplete="tel" placeholder="+7 (999) 123-45-67" required>
                    <span class="error-msg" data-error-for="phone"></span>
                </div>
                <div class="form-group">
                    <label for="${escapeHtml(formId)}-message">Комментарий</label>
                    <textarea id="${escapeHtml(formId)}-message" name="message" rows="2" placeholder="Удобное время для звонка и т.д."></textarea>
                </div>
                <p class="form-error" role="alert" hidden></p>
                <button type="submit" class="btn-submit">Отправить заявку</button>
            </form>
        `;
    }

    async function openCarDetails(carId) {
        if (!modal || !modalBody) return;
        openModal();
        modalBody.innerHTML = loaderMarkup('Загружаем информацию об автомобиле...');

        try {
            const car = await apiRequest(`/api/cars/${encodeURIComponent(carId)}`);
            modalBody.innerHTML = carDetailsMarkup(car);
        } catch (error) {
            modalBody.innerHTML = errorStateMarkup(error.message, 'retry-modal');
            showToast(error.message, 'error');
            const retry = $('#retry-modal', modalBody);
            if (retry) retry.addEventListener('click', () => openCarDetails(carId));
        }
    }

    function initModal() {
        if (!modal) return;

        // Делегирование: клик по любой кнопке «Подробнее» на странице
        document.addEventListener('click', (event) => {
            const openBtn = event.target.closest('.open-modal');
            if (openBtn) {
                const carId = openBtn.dataset.carId;
                if (carId) openCarDetails(carId);
                return;
            }

            // Кнопка «Оставить заявку» внутри карточки товара
            const leadToggle = event.target.closest('.btn-lead-toggle');
            if (leadToggle && modalBody) {
                modalBody.innerHTML = leadFormMarkup({
                    carId: leadToggle.dataset.carId || '',
                    carTitle: leadToggle.dataset.carTitle || '',
                    formId: 'modal',
                });
                const firstInput = $('input[name="name"]', modalBody);
                if (firstInput) firstInput.focus();
            }
        });

        const closeBtn = $('.close-modal', modal);
        if (closeBtn) closeBtn.addEventListener('click', closeModal);

        modal.addEventListener('click', (event) => {
            if (event.target === modal) closeModal();
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && modal.classList.contains('active')) closeModal();
        });
    }

    /* -----------------------------------------------------
       9. ФОРМЫ ЗАЯВОК (POST /api/leads)
       ----------------------------------------------------- */
    function validateLeadForm(form) {
        let isValid = true;

        const nameInput = form.elements.name;
        const phoneInput = form.elements.phone;

        const setError = (field, message) => {
            const input = form.elements[field];
            const errorEl = $(`[data-error-for="${field}"]`, form);
            if (input) input.classList.toggle('error', Boolean(message));
            if (errorEl) errorEl.textContent = message;
        };

        setError('name', '');
        setError('phone', '');
        const formError = $('.form-error', form);
        if (formError) {
            formError.hidden = true;
            formError.textContent = '';
        }

        if (!nameInput || nameInput.value.trim().length < 2) {
            setError('name', 'Введите корректное имя (минимум 2 символа)');
            isValid = false;
        }

        const phoneRegex = /^[\d\s+\-()]{10,18}$/;
        if (!phoneInput || !phoneRegex.test(phoneInput.value.trim())) {
            setError('phone', 'Введите корректный номер телефона');
            isValid = false;
        }

        return isValid;
    }

    async function submitLeadForm(form) {
        if (!validateLeadForm(form)) return;

        const submitBtn = $('button[type="submit"]', form);
        const formError = $('.form-error', form);
        const formData = new FormData(form);

        const payload = {
            name: String(formData.get('name') || '').trim(),
            phone: String(formData.get('phone') || '').trim(),
            message: String(formData.get('message') || '').trim() || null,
        };
        const carId = String(formData.get('car_id') || '').trim();
        payload.car_id = carId ? Number(carId) : null;

        setButtonLoading(submitBtn, true, 'Отправляем...');

        try {
            const created = await apiRequest('/api/leads', { method: 'POST', body: payload });
            showToast(`Заявка №${created.id} успешно отправлена. Мы перезвоним вам в ближайшее время!`, 'success');

            const formType = form.dataset.form;

            if (formType === 'modal' && modalBody) {
                // Динамически обновляем UI модального окна без перезагрузки страницы
                modalBody.innerHTML = `
                    <div class="lead-success-block">
                        <div class="state-icon success-icon" aria-hidden="true">✔</div>
                        <h2 id="modal-title">Заявка принята!</h2>
                        <p>Заявка <strong>№${escapeHtml(created.id)}</strong> успешно сохранена на сервере.</p>
                        <p>Наш менеджер свяжется с вами по номеру <strong>${escapeHtml(created.phone)}</strong>.</p>
                        <button type="button" class="btn-primary" id="modal-done-btn">Закрыть</button>
                    </div>
                `;
                const doneBtn = $('#modal-done-btn', modalBody);
                if (doneBtn) doneBtn.addEventListener('click', closeModal);
            } else {
                // Форма на странице контактов
                const successBox = form.parentElement.querySelector('.form-success');
                if (successBox) {
                    successBox.hidden = false;
                    successBox.innerHTML = `Заявка <strong>№${escapeHtml(created.id)}</strong> принята! Мы свяжемся с вами в ближайшее время.`;
                }
                form.reset();
                setButtonLoading(submitBtn, false);
                // Возвращаем выбранный автомобиль в select после reset
                const carSelect = form.elements.car_id;
                if (carSelect && carId) carSelect.value = carId;
            }
        } catch (error) {
            if (formError) {
                formError.hidden = false;
                formError.textContent = error.message;
            }
            showToast(error.message, 'error');
            setButtonLoading(submitBtn, false);
        }
    }

    function initLeadForms() {
        // Единый обработчик для всех форм заявок на странице (включая созданные динамически)
        document.addEventListener('submit', (event) => {
            const form = event.target.closest('.lead-form');
            if (!form) return;
            event.preventDefault();
            submitLeadForm(form);
        });
    }

    /* -----------------------------------------------------
       10. КОНТАКТЫ: SELECT АВТОМОБИЛЕЙ ИЗ API
       ----------------------------------------------------- */
    async function loadCarOptions() {
        const select = $('#lead-car');
        if (!select) return;

        select.disabled = true;
        select.innerHTML = '<option value="">Загрузка автомобилей...</option>';

        try {
            const data = await apiRequest('/api/cars');
            const cars = Array.isArray(data) ? data : data.items || [];
            select.innerHTML = '<option value="">Не выбран</option>' + cars
                .map((car) => `<option value="${car.id}">${escapeHtml(car.brand)} ${escapeHtml(car.model)} — ${formatPrice(car.price)}</option>`)
                .join('');
        } catch (error) {
            select.innerHTML = '<option value="">Не удалось загрузить список (можно отправить без авто)</option>';
            showToast(`Список автомобилей недоступен: ${error.message}`, 'warning');
        } finally {
            select.disabled = false;
        }
    }

    /* -----------------------------------------------------
       11. СТАРТ
       ----------------------------------------------------- */
    let initialized = false;
    document.addEventListener('DOMContentLoaded', () => {
        if (initialized) return;
        initialized = true;
        initBurger();
        initModal();
        initLeadForms();
        initCatalog();
        loadNovelties();
        loadCarOptions();
    });

    // Экспорт для отладки в консоли
    window.AutoLead = { apiRequest, showToast, loadCatalog, loadNovelties, loadCarOptions };
})();
