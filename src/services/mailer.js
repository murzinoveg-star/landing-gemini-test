"use strict";

const dns = require("dns");
const nodemailer = require("nodemailer");
const { escapeHtml } = require("../utils/security");

const SOURCE_LABELS = {
  callback: "Заказ обратного звонка (Хедер)",
  catalog_pdf: "Запрос каталога с ценами PDF (Hero)",
  quiz_start: "Заявка на подбор квартиры (Hero)",
  quiz_complete: "Пройден квиз подбора квартиры (Секция 3)",
  layout_price: "Запрос точной цены планировки (Секция 4)",
  location_tour: "Запись на просмотр локации и маршрута (Секция 5)",
  mortgage_calc: "Запрос графика платежей / ипотеки (Секция 6)",
  visit_booking: "Запись на экскурсию / презентацию (Финальная форма)",
};

async function createTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } =
    process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  const { address } = await dns.promises.lookup(SMTP_HOST, { family: 4 });

  return nodemailer.createTransport({
    host: address,
    port: Number(SMTP_PORT) || 465,
    secure: String(SMTP_SECURE).toLowerCase() !== "false",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
    tls: {
      servername: SMTP_HOST,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

async function sendLeadEmail(lead) {
  const recipient = process.env.LEAD_RECIPIENT_EMAIL || "eg.murzinov@gmail.com";
  const transporter = await createTransporter();

  if (!transporter) {
    throw new Error("SMTP_NOT_CONFIGURED");
  }

  const sourceLabel = SOURCE_LABELS[lead.source] || "Заявка с сайта";
  const createdAt = new Date().toLocaleString("ru-RU", {
    timeZone: "Europe/Moscow",
  });

  const quizLines = [];
  let quizHtmlRows = "";

  if (lead.quizAnswers) {
    const q = lead.quizAnswers;
    const items = [
      ["Формат квартиры", q.rooms],
      ["Бюджет", q.budget],
      ["Способ покупки", q.payment],
      [
        "Приоритеты",
        q.priorities && q.priorities.length ? q.priorities.join(", ") : "",
      ],
      ["Срок покупки", q.timeline],
    ].filter(([, val]) => Boolean(val));

    items.forEach(([label, val]) => {
      quizLines.push(`${label}: ${val}`);
      quizHtmlRows += `
        <tr>
          <td style="padding: 8px 0; color: #5E6460; width: 170px; border-top: 1px solid #EFECE6;">${escapeHtml(label)}:</td>
          <td style="padding: 8px 0; border-top: 1px solid #EFECE6;">${escapeHtml(val)}</td>
        </tr>`;
    });
  }

  const textBody = [
    "Новая заявка с лендинга ЖК «Линия Парка»",
    "----------------------------------------",
    `Источник: ${sourceLabel}`,
    `Имя: ${lead.name}`,
    `Телефон: ${lead.phone}`,
    lead.channel ? `Способ связи: ${lead.channel}` : null,
    lead.comment ? `Выбранный лот / комментарий: ${lead.comment}` : null,
    quizLines.length ? "\nОтветы квиза:\n" + quizLines.join("\n") : null,
    `\nДата и время (МСК): ${createdAt}`,
  ]
    .filter(Boolean)
    .join("\n");

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #161918; max-width: 600px; margin: 0 auto; border: 1px solid #DFDDD7; border-radius: 12px; padding: 24px;">
      <h2 style="margin: 0 0 16px; font-size: 20px; color: #1F4E3D;">Новая заявка — ЖК «Линия Парка»</h2>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 8px 0; color: #5E6460; width: 170px;">Источник:</td>
          <td style="padding: 8px 0; font-weight: 600;">${escapeHtml(sourceLabel)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #5E6460;">Имя:</td>
          <td style="padding: 8px 0;">${escapeHtml(lead.name)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #5E6460;">Телефон:</td>
          <td style="padding: 8px 0; font-weight: 600;">${escapeHtml(lead.phone)}</td>
        </tr>
        ${
          lead.channel
            ? `<tr>
          <td style="padding: 8px 0; color: #5E6460;">Канал связи:</td>
          <td style="padding: 8px 0;">${escapeHtml(lead.channel)}</td>
        </tr>`
            : ""
        }
        ${
          lead.comment
            ? `<tr>
          <td style="padding: 8px 0; color: #5E6460;">Лот / комментарий:</td>
          <td style="padding: 8px 0; font-weight: 600;">${escapeHtml(lead.comment)}</td>
        </tr>`
            : ""
        }
        ${quizHtmlRows}
        <tr>
          <td style="padding: 8px 0; color: #5E6460; border-top: 1px solid #EFECE6;">Время (МСК):</td>
          <td style="padding: 8px 0; border-top: 1px solid #EFECE6;">${escapeHtml(createdAt)}</td>
        </tr>
      </table>
    </div>
  `;

  await transporter.sendMail({
    from: `"ЖК Линия Парка" <${process.env.SMTP_USER}>`,
    to: recipient,
    subject: `Новая заявка: ${sourceLabel} — ${lead.name}`,
    text: textBody,
    html: htmlBody,
  });
}

module.exports = { sendLeadEmail };
