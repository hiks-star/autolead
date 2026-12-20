/**
 * Заполнение базы данных начальными тестовыми данными.
 * Запуск: npm run seed
 */
import { db, closeDb } from '../src/db.js';

// --if-empty: не перезаписывать существующие данные (используется при деплое)
if (process.argv.includes('--if-empty')) {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM cars').get().count;
  if (existing > 0) {
    console.log(`База уже заполнена (автомобилей — ${existing}), пропускаем seed.`);
    closeDb();
    process.exit(0);
  }
}

const brands = [
  { name: 'BMW', slug: 'bmw', country: 'Германия' },
  { name: 'Audi', slug: 'audi', country: 'Германия' },
  { name: 'Mercedes', slug: 'mercedes', country: 'Германия' },
  { name: 'Volvo', slug: 'volvo', country: 'Швеция' },
  { name: 'Volkswagen', slug: 'volkswagen', country: 'Германия' },
  { name: 'Ford', slug: 'ford', country: 'США' },
];

const cars = [
  {
    brand: 'bmw', model: 'X5 xDrive40i', year: 2024, price: 8_950_000, mileage: 0,
    body_type: 'Внедорожник', fuel_type: 'Бензин', transmission: 'Автомат', color: 'Чёрный',
    image_url: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?q=80&w=800&auto=format&fit=crop',
    description: 'Премиальный внедорожник с полным приводом и панорамной крышей.',
  },
  {
    brand: 'bmw', model: '320i', year: 2022, price: 4_290_000, mileage: 24_500,
    body_type: 'Седан', fuel_type: 'Бензин', transmission: 'Автомат', color: 'Белый',
    image_url: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?q=80&w=800&auto=format&fit=crop',
    description: 'Спортивный седан бизнес-класса в отличном состоянии.',
  },
  {
    brand: 'audi', model: 'A6 45 TFSI', year: 2023, price: 6_450_000, mileage: 12_300,
    body_type: 'Седан', fuel_type: 'Бензин', transmission: 'Робот', color: 'Серый',
    image_url: 'https://images.unsplash.com/photo-1603584173870-7f23fdae1b7a?q=80&w=800&auto=format&fit=crop',
    description: 'Бизнес-седан с полным приводом quattro и матричными фарами.',
  },
  {
    brand: 'audi', model: 'Q7 50 TDI', year: 2021, price: 7_150_000, mileage: 48_000,
    body_type: 'Внедорожник', fuel_type: 'Дизель', transmission: 'Автомат', color: 'Синий',
    image_url: 'https://images.unsplash.com/photo-1603584173870-7f23fdae1b7a?q=80&w=800&auto=format&fit=crop',
    description: 'Просторный семиместный кроссовер для всей семьи.',
  },
  {
    brand: 'mercedes', model: 'E 200', year: 2023, price: 7_400_000, mileage: 8_700,
    body_type: 'Седан', fuel_type: 'Бензин', transmission: 'Автомат', color: 'Чёрный',
    image_url: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?q=80&w=800&auto=format&fit=crop',
    description: 'Седан представительского класса с пакетом AMG Line.',
  },
  {
    brand: 'mercedes', model: 'GLC 300 4MATIC', year: 2024, price: 9_100_000, mileage: 0,
    body_type: 'Кроссовер', fuel_type: 'Бензин', transmission: 'Автомат', color: 'Белый',
    image_url: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?q=80&w=800&auto=format&fit=crop',
    description: 'Новый кроссовер 2024 года с гибридной установкой.',
  },
  {
    brand: 'volvo', model: 'XC60 B5', year: 2023, price: 5_750_000, mileage: 19_800,
    body_type: 'Кроссовер', fuel_type: 'Гибрид', transmission: 'Автомат', color: 'Серебристый',
    image_url: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?q=80&w=800&auto=format&fit=crop',
    description: 'Безопасный и комфортный кроссовер с мягким гибридом.',
  },
  {
    brand: 'volkswagen', model: 'Tiguan 2.0 TSI', year: 2022, price: 3_450_000, mileage: 31_200,
    body_type: 'Кроссовер', fuel_type: 'Бензин', transmission: 'Робот', color: 'Синий',
    image_url: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?q=80&w=800&auto=format&fit=crop',
    description: 'Практичный городской кроссовер с богатой комплектацией.',
  },
  {
    brand: 'volkswagen', model: 'Passat 2.0 TDI', year: 2020, price: 2_650_000, mileage: 68_400,
    body_type: 'Седан', fuel_type: 'Дизель', transmission: 'Робот', color: 'Серый',
    image_url: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?q=80&w=800&auto=format&fit=crop',
    description: 'Надёжный семейный седан с экономичным дизелем.',
  },
  {
    brand: 'ford', model: 'Focus 1.5 EcoBoost', year: 2021, price: 1_980_000, mileage: 42_100,
    body_type: 'Хэтчбек', fuel_type: 'Бензин', transmission: 'Автомат', color: 'Красный',
    image_url: 'https://images.unsplash.com/photo-1563720223185-11003d516935?q=80&w=800&auto=format&fit=crop',
    description: 'Динамичный хэтчбек в комплектации Titanium.',
  },
  {
    brand: 'ford', model: 'Kuga 2.5 Hybrid', year: 2023, price: 3_890_000, mileage: 14_900,
    body_type: 'Кроссовер', fuel_type: 'Гибрид', transmission: 'Автомат', color: 'Белый',
    image_url: 'https://images.unsplash.com/photo-1563720223185-11003d516935?q=80&w=800&auto=format&fit=crop',
    description: 'Гибридный кроссовер с расходом топлива от 5.8 л/100 км.',
  },
];

const leads = [
  { name: 'Иван Петров', phone: '+7 999 123-45-67', message: 'Интересует BMW X5, когда можно на тест-драйв?', car_model: 'X5 xDrive40i' },
  { name: 'Анна Смирнова', phone: '+7 912 555-11-22', message: 'Рассматриваю Audi A6 в кредит.', car_model: 'A6 45 TFSI' },
  { name: 'Сергей Кузнецов', phone: '+7 903 777-88-99', message: 'Хочу узнать цену с учётом trade-in.', car_model: 'XC60 B5' },
];

db.exec('BEGIN');
try {
  db.exec('DELETE FROM leads; DELETE FROM cars; DELETE FROM brands;');
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('leads', 'cars', 'brands');");

  const insertBrand = db.prepare('INSERT INTO brands (name, slug, country) VALUES (?, ?, ?)');
  const brandIds = {};
  for (const b of brands) {
    const result = insertBrand.run(b.name, b.slug, b.country);
    brandIds[b.slug] = Number(result.lastInsertRowid);
  }

  const insertCar = db.prepare(`
    INSERT INTO cars (brand_id, model, year, price, mileage, body_type, fuel_type, transmission, color, image_url, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const carIds = {};
  let carsCount = 0;
  for (const car of cars) {
    const result = insertCar.run(
      brandIds[car.brand], car.model, car.year, car.price, car.mileage,
      car.body_type, car.fuel_type, car.transmission, car.color, car.image_url, car.description,
    );
    carIds[car.model] = Number(result.lastInsertRowid);
    carsCount++;
  }

  const insertLead = db.prepare('INSERT INTO leads (name, phone, message, car_id) VALUES (?, ?, ?, ?)');
  for (const lead of leads) {
    insertLead.run(lead.name, lead.phone, lead.message, carIds[lead.car_model] ?? null);
  }

  db.exec('COMMIT');
  console.log(`База заполнена: брендов — ${brands.length}, автомобилей — ${carsCount}, заявок — ${leads.length}`);
} catch (err) {
  db.exec('ROLLBACK');
  console.error('Ошибка заполнения БД:', err);
  process.exitCode = 1;
} finally {
  closeDb();
}
