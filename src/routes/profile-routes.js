import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { updateProfileController, updatePasswordController } from "../controller/profile-controller.js";

const profileRouter = express.Router();

profileRouter.patch("/password", authMiddleware, updatePasswordController);
profileRouter.patch("/", authMiddleware, updateProfileController);

export { profileRouter };
