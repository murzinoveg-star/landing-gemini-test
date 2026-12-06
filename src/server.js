"use strict";

require("dotenv").config();

const path = require("path");
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const cookieParser = require("cookie-parser");

const {
  generateCsrfToken,
  safeCompare,
  validateLeadPayload
} = require("./utils/security");
const { sendLeadEmail } = require("./services/mailer");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || `http://localhost:${PORT}`;

// Скрываем технологический стек и корректно работаем за reverse proxy
app.disable("x-powered-by");
app.set("trust proxy", 1);

// Строгие заголовки безопасности и Content-Security-Policy (без unsafe-inline)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: IS_PROD ? [] : null
      }
    },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" }
  })
);

// Базовый лимит запросов для защиты от DoS
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false
});
app.use(globalLimiter);

// Строгий лимит на отправку форм (антиспам)
const leadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    message: "Слишком много отправок. Пожалуйста, повторите попытку через 15 минут."
  }
});

// Ограничение размера JSON-тела запроса
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

// Статические файлы без доступа к скрытым файлам
app.use(
  express.static(path.join(__dirname, "..", "public"), {
    dotfiles: "ignore",
    etag: true,
    maxAge: IS_PROD ? "1d" : 0
  })
);

// Выдача CSRF-токена (Double-Submit Cookie с HttpOnly + SameSite=Strict)
app.get("/api/csrf-token", (req, res) => {
  const token = generateCsrfToken();
  res.cookie("csrf_token", token, {
    httpOnly: true,
    sameSite: "strict",
    secure: IS_PROD,
    maxAge: 2 * 60 * 60 * 1000
  });
  res.json({ csrfToken: token });
});

// Проверка Origin и CSRF-токена для мутирующих запросов
function verifyCsrfAndOrigin(req, res, next) {
  const origin = req.get("origin");
  if (origin && origin !== ALLOWED_ORIGIN) {
    return res.status(403).json({
      ok: false,
      message: "Запрос отклонён политикой безопасности (Origin)."
    });
  }

  const cookieToken = req.cookies && req.cookies.csrf_token;
  const headerToken = req.get("x-csrf-token");

  if (!cookieToken || !headerToken || !safeCompare(cookieToken, headerToken)) {
    return res.status(403).json({
      ok: false,
      message: "Сессия формы устарела. Обновите страницу и попробуйте снова."
    });
  }

  return next();
}

// Обработчик отправки форм на eg.murzinov@gmail.com
app.post("/api/lead", leadLimiter, verifyCsrfAndOrigin, async (req, res) => {
  const validation = validateLeadPayload(req.body);

  if (!validation.valid) {
    return res.status(400).json({
      ok: false,
      message: "Проверьте корректность заполнения полей.",
      errors: validation.errors
    });
  }

  // Если сработал honeypot — имитируем успех для бота без отправки письма
  if (validation.isBot) {
    return res.status(200).json({
      ok: true,
      message: "Заявка принята! Менеджер свяжется с вами в течение 15 минут."
    });
  }

  try {
    await sendLeadEmail(validation.data);
    return res.status(200).json({
      ok: true,
      message: "Заявка принята! Менеджер свяжется с вами в течение 15 минут."
    });
  } catch (err) {
    if (err.message === "SMTP_NOT_CONFIGURED") {
      console.error("[Mailer] SMTP не настроен. Заполните .env по шаблону .env.example.");
      return res.status(503).json({
        ok: false,
        message: "Почтовый сервис временно не настроен на сервере. Проверьте файл .env."
      });
    }

    console.error("[Mailer] Ошибка отправки письма:", err.message);
    return res.status(500).json({
      ok: false,
      message: "Не удалось отправить заявку. Попробуйте позже или позвоните нам."
    });
  }
});

// Защищённый 404 без утечки структуры сервера
app.use((req, res) => {
  res.status(404).json({ ok: false, message: "Ресурс не найден." });
});

// Глобальный обработчик ошибок без показа stack trace
app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ ok: false, message: "Некорректный JSON в запросе." });
  }
  console.error("[Server Error]", err.message);
  return res.status(500).json({ ok: false, message: "Внутренняя ошибка сервера." });
});

app.listen(PORT, () => {
  console.log(`Сервер ЖК «Линия Парка» запущен: http://localhost:${PORT}`);
  console.log(`Получатель заявок: ${process.env.LEAD_RECIPIENT_EMAIL || "eg.murzinov@gmail.com"}`);
});
