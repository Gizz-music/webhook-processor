<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

# Обработка оплаты подписок (Webhook Processor)

NestJS + TypeORM + PostgreSQL для надежной обработки платежных уведомлений от банка.

## Архитектурные решения

1. **Гарантия атомарности:**
   Вся бизнес-логика внутри `PaymentService` обернута в единую ACID-транзакцию через метод `dataSource.transaction()`. Если сервер упадет, прервется соединение с БД или произойдет сбой на этапе выдачи подписки, СУБД автоматически выполнит `ROLLBACK`. Состояние «деньги списаны, но доступ не предоставлен» физически невозможно.


2. **Защита от дубликатов / Идемпотентность:**
   Реализована двухслойная защита от повторных вебхуков (включая проблему Race Condition при одновременных запросах):
   - _На уровне приложения:_ Перед началом транзакции проверяется существование `payment_id` в базе.
   - _На уровне СУБД:_ Поле `payment_id` в таблице `payments` защищено уникальным индексом (`@Index({ unique: true })`). При одновременной атаке запросами база данных выбросит ошибку `23505` (Unique Violation), код перехватит её, залогирует инцидент и корректно вернет банку статус `200 OK`, чтобы остановить повторные отправки.


3. **Локальное окружение:**
   Для стабильной и быстрой проверки приложения база данных вынесена в изолированный Docker-контейнер, а само NestJS приложение запускается локально. Это обеспечивает прозрачное логирование в терминале и исключает проблемы с кэшированием путей компиляции `dist/` внутри Docker-образов.


4. **Оптимизация SQL-запроса:**
   В файле `query.sql` для поиска пользователей без посещений за последние 30 дней использован оператор `NOT EXISTS` вместо связки `LEFT JOIN ... WHERE ... IS NULL`. На реальных объемах данных (миллионы строк посещений) `NOT EXISTS` работает значительно быстрее за счет механизма Early Exit (прекращает сканирование индекса, как только натыкается на первое совпадение).

---

## Инструкция по запуску

Для запуска проекта вам понадобятся установленные **Node.js (v18+)** и **Docker Desktop**.

### Шаг 1. Запуск базы данных (PostgreSQL)

Разверните контейнер с базой данных из корневой директории проекта:

```bash
docker-compose up -d
```

_Контейнер поднимет базу `subscription_payment` на стандартном порту `5432`._

### Шаг 2. Установка зависимостей

Установите пакеты проекта (включая драйвер `pg` для работы TypeORM):

```bash
npm install
```

### Шаг 3. Запуск NestJS приложения

Запустите сервер в режиме разработки:

```bash
npm run start:dev
```

_При старте приложения TypeORM автоматически инициализирует все 3 таблицы (`users`, `payments`, `subscriptions`) благодаря флагу `synchronize: true`._

Сервер будет доступен по адресу: `http://localhost:3000`

---

## Тестирование эндпоинта (Postman)

Отправьте `POST` запрос на адрес `http://localhost:3000/webhook/payment`

**Тело запроса (Body -> raw -> JSON):**

```json
{
  "payment_id": "abc-123",
  "user_id": 42,
  "amount": 4900,
  "status": "CONFIRMED"
}
```

- **Первый клик (Send):** Возвращает `200 OK` и статус активации подписки.
- **Второй клик (Send с тем же ID):** Снова возвращает `200 OK` с сообщением `"Already processed"`. В консоли приложения сработает лог защиты от дубликатов.
