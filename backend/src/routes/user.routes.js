import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import {
  changePassword,
  getProfile,
  updateAvatar,
  updateProfile,
} from "../controllers/user.controller.js";

const router = Router();

router.get("/profile", authenticate, getProfile);
router.patch("/profile", authenticate, updateProfile);
router.patch("/avatar", authenticate, updateAvatar);
router.patch("/password", authenticate, changePassword);

export default router;
