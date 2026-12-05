import "dotenv/config";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";

const gmailOAuthVariables = [
  "GMAIL_OAUTH_CLIENT_ID",
  "GMAIL_OAUTH_CLIENT_SECRET",
  "GMAIL_OAUTH_REFRESH_TOKEN",
];
const gmailApiConfigured = gmailOAuthVariables.every((name) =>
  process.env[name]?.trim()
);

const smtpTransporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth:
        process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD
          ? {
              user: process.env.EMAIL_USER,
              pass: process.env.EMAIL_APP_PASSWORD,
            }
          : undefined,
    })
  : nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_APP_PASSWORD,
      },
    });

let cachedAccessToken;
let accessTokenExpiresAt = 0;

const getGmailAccessToken = async () => {
  if (cachedAccessToken && Date.now() < accessTokenExpiresAt) {
    return cachedAccessToken;
  }

  const body = new URLSearchParams({
    client_id: process.env.GMAIL_OAUTH_CLIENT_ID,
    client_secret: process.env.GMAIL_OAUTH_CLIENT_SECRET,
    refresh_token: process.env.GMAIL_OAUTH_REFRESH_TOKEN,
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(10_000),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok || typeof data?.access_token !== "string") {
    const errorCode =
      typeof data?.error === "string" ? `: ${data.error}` : "";
    throw new Error(
      `Google OAuth token refresh failed (HTTP ${response.status}${errorCode})`
    );
  }

  cachedAccessToken = data.access_token;
  accessTokenExpiresAt =
    Date.now() + Math.max((Number(data.expires_in || 3600) - 60) * 1000, 0);

  return cachedAccessToken;
};

const encodeMimeHeader = (value) =>
  `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;

const encodeMimeBody = (value) =>
  Buffer.from(value, "utf8")
    .toString("base64")
    .match(/.{1,76}/g)
    ?.join("\r\n") || "";

const assertHeaderValue = (name, value) => {
  if (typeof value !== "string" || /[\r\n]/.test(value)) {
    throw new Error(`Invalid email ${name}`);
  }
};

const createRawMessage = ({ to, subject, text, html }) => {
  const from = process.env.EMAIL_USER;
  assertHeaderValue("sender", from);
  assertHeaderValue("recipient", to);
  assertHeaderValue("subject", subject);

  const boundary = `alternative_${randomUUID()}`;
  const mimeMessage = [
    `From: ${encodeMimeHeader("Sistema de Autenticación")} <${from}>`,
    `To: ${to}`,
    `Subject: ${encodeMimeHeader(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    encodeMimeBody(text || ""),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    encodeMimeBody(html || ""),
    `--${boundary}--`,
    "",
  ].join("\r\n");

  return Buffer.from(mimeMessage, "utf8").toString("base64url");
};

const sendWithGmailApi = async ({ to, subject, text, html }) => {
  const accessToken = await getGmailAccessToken();
  const response = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        raw: createRawMessage({ to, subject, text, html }),
      }),
      signal: AbortSignal.timeout(10_000),
    }
  );
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorCode =
      typeof data?.error?.status === "string"
        ? `: ${data.error.status}`
        : "";
    throw new Error(
      `Gmail API send failed (HTTP ${response.status}${errorCode})`
    );
  }

  return data;
};

export const sendEmail = async ({ to, subject, text, html }) => {
  if (gmailApiConfigured) {
    return sendWithGmailApi({ to, subject, text, html });
  }

  return smtpTransporter.sendMail({
    from: `"Sistema de Autenticación" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html,
  });
};

export default smtpTransporter;
