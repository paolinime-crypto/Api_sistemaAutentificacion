import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Session from "../models/Session.js";
import {
  avatarSchema,
  changePasswordSchema,
  profileUpdateSchema,
} from "../validators/auth.validator.js";
import { sendVerificationCode } from "../services/emailVerification.js";

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Error al consultar perfil:", error);
    return res.status(500).json({
      success: false,
      message: "Error al consultar perfil",
    });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const validation = profileUpdateSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Los datos del perfil son inválidos",
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    const { name, email } = validation.data;
    const emailChanged = email !== undefined && email !== user.email;

    if (emailChanged) {
      const existingUser = await User.findOne({
        email,
        _id: { $ne: user._id },
      });
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "El correo electrónico ya está registrado",
        });
      }

      user.email = email;
      user.isEmailVerified = false;
    }

    if (name !== undefined) user.name = name;
    await user.save();

    if (emailChanged) {
      await Session.updateMany(
        { user: user._id, revokedAt: null },
        { revokedAt: new Date() }
      );
      try {
        await sendVerificationCode(user);
      } catch (error) {
        console.error("Error al enviar verificación al nuevo correo:", error);
        return res.status(503).json({
          success: false,
          message:
            "Perfil actualizado, pero no se pudo enviar el código. Solicita uno nuevo.",
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: emailChanged
        ? "Perfil actualizado. Verifica tu nuevo correo antes de volver a iniciar sesión."
        : "Perfil actualizado correctamente",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Error al actualizar perfil:", error);
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "El correo electrónico ya está registrado",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Error al actualizar perfil",
    });
  }
};

export const updateAvatar = async (req, res) => {
  const validation = avatarSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "La URL de la fotografía no es válida",
    });
  }

  try {
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { avatarUrl: validation.data.avatarUrl },
      { new: true, runValidators: true }
    );
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Fotografía de perfil actualizada",
      avatarUrl: user.avatarUrl,
    });
  } catch (error) {
    console.error("Error al actualizar fotografía:", error);
    return res.status(500).json({
      success: false,
      message: "Error al actualizar fotografía",
    });
  }
};

export const changePassword = async (req, res) => {
  const validation = changePasswordSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Los datos para cambiar la contraseña son inválidos",
    });
  }

  try {
    const user = await User.findById(req.user.id).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    const passwordMatches = await bcrypt.compare(
      validation.data.currentPassword,
      user.password
    );
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "La contraseña actual es incorrecta",
      });
    }

    user.password = await bcrypt.hash(validation.data.newPassword, 12);
    await user.save();
    await Session.updateMany(
      {
        user: user._id,
        revokedAt: null,
        _id: { $ne: req.user.sessionId },
      },
      { revokedAt: new Date() }
    );

    return res.status(200).json({
      success: true,
      message: "Contraseña actualizada; se cerraron las demás sesiones",
    });
  } catch (error) {
    console.error("Error al cambiar contraseña:", error);
    return res.status(500).json({
      success: false,
      message: "Error al cambiar contraseña",
    });
  }
};
