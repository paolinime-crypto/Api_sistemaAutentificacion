
import crypto from "crypto";
import User from "../models/User.js";
import PasswordReset from "../models/PasswordReset.js";
import { hashToken } from "../utils/token.js";
import { sendEmail } from "../config/mailer.js";
import Session from "../models/Session.js";
import bcrypt from "bcryptjs";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../validators/auth.validator.js";

// SOLICITAR RECUPERACIÓN DE CONTRASEÑA
export const requestPasswordReset = async (req, res) => {
  try {
    const validation = forgotPasswordSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "El correo electrónico no es válido",
      });
    }

    const user = await User.findOne({
      email: validation.data.email,
      isActive: true,
    });

    // No revelar si el correo existe
    if (!user) {
      return res.status(200).json({
        success: true,
        message: "Si el correo está registrado, recibirás instrucciones",
      });
    }

    // Invalidar solicitudes anteriores pendientes
    await PasswordReset.deleteMany({
      user: user._id,
      usedAt: null,
    });

    // Generar código seguro
    const resetToken = crypto.randomBytes(32).toString("hex");

    // Guardar solamente el hash
    await PasswordReset.create({
      user: user._id,
      tokenHash: hashToken(resetToken),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    // Crear enlace de recuperación
    const resetUrl = new URL(
      `/reset-password?token=${encodeURIComponent(resetToken)}`,
      process.env.FRONTEND_URL || process.env.CLIENT_URL
    ).toString();

    try {
      await sendEmail({
        to: user.email,
        subject: "Recuperación de contraseña",
        text: `Para cambiar tu contraseña, abre este enlace: ${resetUrl}. El enlace vence en 15 minutos.`,
        html: `
          <h2>Recuperación de contraseña</h2>
          <p>Recibimos una solicitud para cambiar tu contraseña.</p>
          <p>Haz clic en el siguiente enlace:</p>
          <a href="${resetUrl}">Cambiar mi contraseña</a>
          <p>Este enlace vence en 15 minutos.</p>
          <p>Si no solicitaste este cambio, ignora este correo.</p>
        `,
      });
    } catch (error) {
      console.error("Error al enviar correo de recuperación:", error);
      return res.status(503).json({
        success: false,
        message: "No se pudo enviar el correo de recuperación",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Si el correo está registrado, recibirás instrucciones",
    });
  } catch (error) {
    console.error("Error al solicitar recuperación:", error);

    return res.status(500).json({
      success: false,
      message: "No se pudo procesar la solicitud de recuperación",
    });
  }
};


// CAMBIAR CONTRASEÑA
export const resetPassword = async (req, res) => {
  try {
    const validation = resetPasswordSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "El enlace o la nueva contraseña no son válidos",
      });
    }
    const { token, newPassword } = validation.data;

    const now = new Date();
    const passwordReset = await PasswordReset.findOneAndUpdate(
      {
        tokenHash: hashToken(token),
        usedAt: null,
        expiresAt: { $gt: now },
      },
      { $set: { usedAt: now } },
      { new: true }
    );

    if (!passwordReset) {
      return res.status(400).json({
        success: false,
        message: "El enlace es inválido, venció o ya fue utilizado",
      });
    }

    // Buscar usuario
    const user = await User.findById(passwordReset.user);

    if (!user || !user.isActive) {
      return res.status(400).json({
        success: false,
        message: "No se pudo completar la recuperación",
      });
    }

    await Session.updateMany(
      { user: user._id, revokedAt: null },
      { revokedAt: now }
    );

    user.password = await bcrypt.hash(newPassword, 12);
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    await PasswordReset.deleteMany({
      user: user._id,
      _id: { $ne: passwordReset._id },
    });
    res.clearCookie("authToken", { path: "/" });

    return res.status(200).json({
      success: true,
      message: user.isEmailVerified
        ? "Contraseña actualizada correctamente. Inicia sesión nuevamente."
        : "Contraseña actualizada. Verifica tu correo antes de iniciar sesión.",
      email: user.email,
      isEmailVerified: user.isEmailVerified,
    });
  } catch (error) {
    console.error("Error al cambiar contraseña:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno del servidor",
    });
  }
};
