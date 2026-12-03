import { Router } from "express";

import {
  register,
  login,
  logout,
  logoutAll,
  verifyEmail,
  resendVerification,
} from "../controllers/auth.controller.js";

import { authenticate } from "../middlewares/auth.middleware.js";
import {
  loginLimiter,
  passwordResetLimiter,
  registerLimiter,
  verificationLimiter,
} from "../middlewares/rateLimit.middleware.js";

const router = Router();

router.post("/register", registerLimiter, register);
router.post("/login", loginLimiter, login);
router.post("/verify-email", verificationLimiter, verifyEmail);
router.post("/resend-verification", verificationLimiter, resendVerification);
router.post("/logout", authenticate, logout);
router.post("/logout-all", authenticate, logoutAll);

export default router;
