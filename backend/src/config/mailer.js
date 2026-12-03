
import "dotenv/config";
import nodemailer from "nodemailer";

const transporter = process.env.SMTP_HOST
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

// Enviar correos electrónicos
export const sendEmail = async ({ to, subject, text, html }) => {
  return await transporter.sendMail({
    from: `"Sistema de Autenticación" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html,
  });
};

export default transporter;

