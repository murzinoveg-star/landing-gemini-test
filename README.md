# ЖК «Линия Парка» — Лендинг на Node.js + Tailwind CSS

В проект включены фиксированный хедер, **2 первые секции** (Hero и Преимущества) на 4-колоночной сетке (`100%` до `1920px`) и защищённая форма отправки заявок на `eg.murzinov@gmail.com`.

## Быстрый старт (Git Bash)

```bash
cd liniya-parka-landing
npm install
cp .env.example .env
```

Откройте `.env` и заполните SMTP-данные (`SMTP_USER` и `SMTP_PASS`). Для Gmail создайте **Пароль приложения** в настройках Google-аккаунта (раздел «Безопасность» → «Двухэтапная аутентификация» → «Пароли приложений»).

Затем соберите Tailwind CSS и запустите сервер:

```bash
npm run build:css
npm start
```

Откройте в браузере: `http://localhost:3000`

## Реализованные меры безопасности

- **Helmet + строгий CSP**: запрещены inline-скрипты (`script-src 'self'`), фрейминг (`frame-ancestors 'none'`) и загрузка сторонних объектов.
- **CSRF-защита**: Double-Submit Cookie (`HttpOnly`, `SameSite=Strict`) с проверкой заголовка `X-CSRF-Token` через `crypto.timingSafeEqual` и сверкой `Origin`.
- **Rate Limiting**: ограничение на `/api/lead` — не более 5 заявок с одного IP за 15 минут.
- **Защита от ботов и инъекций**: скрытое honeypot-поле, валидация типов/длин, лимит JSON `16kb`, экранирование HTML в письмах и удаление `\r\n` от Email Header Injection.
