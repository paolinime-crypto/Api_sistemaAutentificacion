import jwt from "jsonwebtoken";
import Session from "../models/Session.js";
import { hashToken } from "../utils/token.js";

export const authenticate = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;
    const bearerToken =
      authorization && authorization.startsWith("Bearer ")
        ? authorization.split(" ")[1]
        : null;
    const token = bearerToken || req.cookies?.authToken;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Token no proporcionado",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const session = await Session.findOne({
      tokenHash: hashToken(token),
      user: decoded.id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).populate("user", "isActive isEmailVerified role");

    if (!session || !session.user || !session.user.isActive) {
      return res.status(401).json({
        success: false,
        message: "Sesión inválida o cerrada",
      });
    }

    if (!session.user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        message: "Verifica tu correo electrónico para continuar",
      });
    }

    req.user = {
      id: decoded.id,
      role: session.user.role,
      sessionId: session._id,
    };

    return next();
  } catch (error) {
    if (
      ["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(
        error.name
      )
    ) {
      return res.status(401).json({
        success: false,
        message: "Token inválido o expirado",
      });
    }

    console.error("Error al autenticar sesión:", error);
    return res.status(500).json({
      success: false,
      message: "Error interno del servidor",
    });
  }
};
