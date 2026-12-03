import crypto from "crypto";
import EmailVerification from "../models/EmailVerification.js";
import { sendEmail } from "../config/mailer.js";
import { hashVerificationCode } from "../utils/token.js";

export const sendVerificationCode = async (user) => {
  const code = crypto.randomInt(100000, 1000000).toString();

  await EmailVerification.deleteMany({ user: user._id });
  await EmailVerification.create({
    user: user._id,
    codeHash: hashVerificationCode(code),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  await sendEmail({
    to: user.email,
    subject: "Verifica tu correo electrónico",
    text: `Tu código de verificación es ${code}. Vence en 15 minutos.`,
    html: `
      <h2>Verifica tu correo electrónico</h2>
      <p>Introduce este código para activar tu cuenta:</p>
      <p><strong>${code}</strong></p>
      <p>El código vence en 15 minutos.</p>
    `,
  });
};
