
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "../models/User.js";
import Session from "../models/Session.js";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";
import { hashToken } from "../utils/token.js";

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

    return res.status(201).json({
      success: true,
      message: "Cuenta creada correctamente. Ya puedes iniciar sesión.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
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

