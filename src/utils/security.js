"use strict";

const crypto = require("crypto");

const ALLOWED_SOURCES = new Set([
  "callback",
  "catalog_pdf",
  "quiz_start",
  "quiz_complete",
  "layout_price",
  "location_tour",
  "mortgage_calc",
  "visit_booking",
]);

const ALLOWED_CHANNELS = new Set(["Telegram", "WhatsApp", "Звонок"]);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripHeaderInjection(value) {
  return String(value)
    .replace(/[\r\n]+/g, " ")
    .trim();
}

function safeCompare(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateCsrfToken() {
  return crypto.randomBytes(32).toString("hex");
}

function sanitizeQuizAnswers(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const cleanStr = (val, maxLen = 120) => {
    if (typeof val !== "string") return "";
    return stripHeaderInjection(val).slice(0, maxLen);
  };

  const priorities = Array.isArray(raw.priorities)
    ? raw.priorities
        .filter((item) => typeof item === "string")
        .slice(0, 6)
        .map((item) => stripHeaderInjection(item).slice(0, 80))
        .filter(Boolean)
    : [];

  return {
    rooms: cleanStr(raw.rooms, 80),
    budget: cleanStr(raw.budget, 80),
    payment: cleanStr(raw.payment, 80),
    priorities,
    timeline: cleanStr(raw.timeline, 80),
  };
}

function validateLeadPayload(body) {
  const errors = {};

  if (!body || typeof body !== "object") {
    return { valid: false, errors: { form: "Некорректный формат запроса." } };
  }

  // Honeypot-поле против ботов
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return { valid: true, isBot: true };
  }

  const rawSource =
    typeof body.source === "string" ? body.source.trim() : "callback";
  const source = ALLOWED_SOURCES.has(rawSource) ? rawSource : "callback";
  const isQuiz = source === "quiz_complete";

  const rawName = typeof body.name === "string" ? body.name.trim() : "";
  const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
  const rawComment =
    typeof body.comment === "string" ? body.comment.trim() : "";
  const rawChannel =
    typeof body.channel === "string" ? body.channel.trim() : "";
  const consent = body.consent === true;

  // В квизе имя необязательно, в обычных формах — обязательно
  if (!isQuiz || rawName.length > 0) {
    if (rawName.length < 2 || rawName.length > 80) {
      errors.name = "Укажите имя длиной от 2 до 80 символов.";
    } else if (!/^[А-Яа-яЁёA-Za-z\s-]+$/.test(rawName)) {
      errors.name = "Имя может содержать только буквы, пробелы и дефис.";
    }
  }

  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    errors.phone = "Введите корректный номер телефона.";
  }

  if (!consent) {
    errors.consent = "Необходимо согласие на обработку персональных данных.";
  }

  if (rawComment.length > 300) {
    errors.comment = "Комментарий не должен превышать 300 символов.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const channel = ALLOWED_CHANNELS.has(rawChannel) ? rawChannel : "";
  const quizAnswers = isQuiz ? sanitizeQuizAnswers(body.quizAnswers) : null;

  return {
    valid: true,
    isBot: false,
    data: {
      name: rawName ? stripHeaderInjection(rawName) : "Клиент из квиза",
      phone: stripHeaderInjection(rawPhone),
      source,
      channel,
      comment: stripHeaderInjection(rawComment),
      quizAnswers,
    },
  };
}

module.exports = {
  escapeHtml,
  stripHeaderInjection,
  safeCompare,
  generateCsrfToken,
  validateLeadPayload,
};
