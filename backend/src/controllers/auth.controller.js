
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "../models/User.js";
import Session from "../models/Session.js";
import EmailVerification from "../models/EmailVerification.js";
import {
  loginSchema,
  registerSchema,
  verifyEmailSchema,
} from "../validators/auth.validator.js";
import { hashToken, hashVerificationCode } from "../utils/token.js";
import { sendVerificationCode } from "../services/emailVerification.js";

// REGISTRO DE USUARIOS
export const register = async (req, res) => {
  try {
    // Validar los datos recibidos
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Datos de registro inválidos",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const { name, email, password } = validation.data;

    // Comprobar si el correo ya existe
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "El correo electrónico ya está registrado",
      });
    }

    // Encriptar contraseña
    const hashedPassword = await bcrypt.hash(password, 12);

    // Crear usuario
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: "user",
    });

    try {
      await sendVerificationCode(user);
    } catch (error) {
      console.error("Error al enviar código de verificación:", error);
      return res.status(503).json({
        success: false,
        message:
          "La cuenta se creó, pero no se pudo enviar el código. Solicita uno nuevo.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Usuario registrado. Revisa tu correo para verificar la cuenta.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
      },
    });
  } catch (error) {
    console.error("Error en registro:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "El correo electrónico ya está registrado",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Error interno del servidor",
    });
  }
};

// INICIO DE SESIÓN
export const login = async (req, res) => {
  try {
    const validation = loginSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Correo y contraseña son obligatorios",
      });
    }
    const { email, password } = validation.data;

    // Buscar usuario
    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Credenciales incorrectas",
      });
    }

    // Comprobar si la cuenta está activa
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "La cuenta está desactivada",
      });
    }

    // Comprobar si la cuenta está bloqueada
    if (user.lockUntil && user.lockUntil > new Date()) {
      return res.status(423).json({
        success: false,
        message: "Cuenta bloqueada durante 15 minutos",
      });
    }

    // Restablecer bloqueo si ya venció
    if (user.lockUntil && user.lockUntil <= new Date()) {
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      await user.save();
    }

    // Comparar contraseña
    const passwordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordCorrect) {
      user.failedLoginAttempts += 1;

      // Bloquear después de cinco intentos
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      }

      await user.save();

      return res.status(
        user.lockUntil ? 423 : 401
      ).json({
        success: false,
        message: user.lockUntil
          ? "Cuenta bloqueada durante 15 minutos"
          : "Credenciales incorrectas",
      });
    }

    if (!user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        message: "Verifica tu correo electrónico antes de iniciar sesión",
      });
    }

    // Restablecer intentos fallidos
    user.failedLoginAttempts = 0;
    user.lockUntil = null;

    await user.save();

    // Generar JWT
    const expiresIn = process.env.JWT_EXPIRES_IN || "15m";

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn,
      }
    );

    // Obtener fecha de vencimiento del token
    const decoded = jwt.decode(token);

    // Registrar sesión en MongoDB
    await Session.create({
      user: user._id,
      tokenHash: hashToken(token),
      expiresAt: new Date(decoded.exp * 1000),
    });

    res.cookie("authToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "strict" : "lax",
      expires: new Date(decoded.exp * 1000),
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Inicio de sesión correcto",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Error en login:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno del servidor",
    });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const validation = verifyEmailSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Correo o código de verificación inválido",
      });
    }

    const { email, code } = validation.data;
    const user = await User.findOne({ email, isActive: true });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "El código es inválido o venció",
      });
    }

    if (user.isEmailVerified) {
      return res.status(200).json({
        success: true,
        message: "El correo electrónico ya está verificado",
      });
    }

    const verification = await EmailVerification.findOneAndUpdate(
      {
        user: user._id,
        expiresAt: { $gt: new Date() },
        attempts: { $lt: 5 },
      },
      { $inc: { attempts: 1 } },
      { new: true }
    ).select("+codeHash");

    if (!verification) {
      return res.status(400).json({
        success: false,
        message: "El código es inválido o venció",
      });
    }

    if (verification.codeHash !== hashVerificationCode(code)) {
      if (verification.attempts >= 5) {
        await EmailVerification.deleteOne({ _id: verification._id });
      }
      return res.status(400).json({
        success: false,
        message: "El código es inválido o venció",
      });
    }

    user.isEmailVerified = true;
    await user.save();
    await EmailVerification.deleteOne({ _id: verification._id });

    return res.status(200).json({
      success: true,
      message: "Correo electrónico verificado correctamente",
    });
  } catch (error) {
    console.error("Error al verificar correo:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno del servidor",
    });
  }
};

export const resendVerification = async (req, res) => {
  try {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "El correo electrónico no es válido",
      });
    }

    const user = await User.findOne({ email, isActive: true });
    if (user && !user.isEmailVerified) {
      await sendVerificationCode(user);
    }

    return res.status(200).json({
      success: true,
      message: "Si la cuenta necesita verificación, recibirás un código",
    });
  } catch (error) {
    console.error("Error al reenviar código de verificación:", error);
    return res.status(503).json({
      success: false,
      message: "No se pudo enviar el código de verificación",
    });
  }
};

// CIERRE DE SESIÓN
export const logout = async (req, res) => {
  try {
    await Session.findByIdAndUpdate(req.user.sessionId, {
      revokedAt: new Date(),
    });
    res.clearCookie("authToken", { path: "/" });

    return res.status(200).json({
      success: true,
      message: "Sesión cerrada correctamente",
    });
  } catch (error) {
    console.error("Error en logout:", error);

    return res.status(500).json({
      success: false,
      message: "Error interno del servidor",
    });
  }
};

export const logoutAll = async (req, res) => {
  try {
    await Session.updateMany(
      { user: req.user.id, revokedAt: null },
      { revokedAt: new Date() }
    );
    res.clearCookie("authToken", { path: "/" });

    return res.status(200).json({
      success: true,
      message: "Todas las sesiones fueron cerradas",
    });
  } catch (error) {
    console.error("Error al cerrar todas las sesiones:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno del servidor",
    });
  }
};

