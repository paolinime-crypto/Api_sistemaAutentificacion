
import { Router } from "express";

import {
  requestPasswordReset,
  resetPassword,
} from "../controllers/password.controller.js";
import { passwordResetLimiter } from "../middlewares/rateLimit.middleware.js";

const router = Router();

// Solicitar recuperación
router.post("/forgot-password", passwordResetLimiter, requestPasswordReset);

// Establecer nueva contraseña
router.post("/reset-password", passwordResetLimiter, resetPassword);

export default router;
