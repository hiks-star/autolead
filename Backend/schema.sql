-- ============================================================
-- AutoLead — схема базы данных (SQLite)
-- Лабораторная работа №3
-- ============================================================

PRAGMA foreign_keys = ON;

-- Марки автомобилей (справочник)
CREATE TABLE IF NOT EXISTS brands (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL UNIQUE,          -- Отображаемое название (BMW)
    slug       TEXT    NOT NULL UNIQUE,          -- Идентификатор для фильтров (bmw)
    country    TEXT    NOT NULL,                 -- Страна происхождения
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Каталог автомобилей
CREATE TABLE IF NOT EXISTS cars (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    brand_id    INTEGER NOT NULL,                -- Внешний ключ на brands.id
    model       TEXT    NOT NULL,                -- Модель (X5, A6, ...)
    year        INTEGER NOT NULL CHECK (year BETWEEN 1950 AND 2100),
    price       INTEGER NOT NULL CHECK (price > 0),     -- Цена в рублях
    mileage     INTEGER NOT NULL DEFAULT 0 CHECK (mileage >= 0), -- Пробег, км
    body_type   TEXT    NOT NULL,                -- Тип кузова
    fuel_type   TEXT    NOT NULL DEFAULT 'Бензин',
    transmission TEXT   NOT NULL DEFAULT 'Автомат',
    color       TEXT,
    image_url   TEXT,
    description TEXT,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE RESTRICT
);

-- Заявки с сайта (кнопка «Оставить заявку»)
CREATE TABLE IF NOT EXISTS leads (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    phone      TEXT    NOT NULL,
    message    TEXT,
    car_id     INTEGER,
    status     TEXT    NOT NULL DEFAULT 'new'
               CHECK (status IN ('new', 'in_progress', 'done', 'rejected')),
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_cars_brand_id ON cars(brand_id);
CREATE INDEX IF NOT EXISTS idx_leads_car_id   ON leads(car_id);
