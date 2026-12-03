import { rateLimit } from "express-rate-limit";

const createLimiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({ success: false, message }),
  });

export const registerLimiter = createLimiter(
  10,
  "Demasiados intentos de registro. Inténtalo más tarde."
);
export const loginLimiter = createLimiter(
  10,
  "Demasiados intentos de inicio de sesión. Inténtalo más tarde."
);
export const verificationLimiter = createLimiter(
  5,
  "Demasiadas solicitudes de verificación. Inténtalo más tarde."
);
export const passwordResetLimiter = createLimiter(
  5,
  "Demasiadas solicitudes de recuperación. Inténtalo más tarde."
);
