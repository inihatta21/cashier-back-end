import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { authorizeRoles } from "../middleware/role-middleware.js";
import { updateProfileController, updatePasswordController } from "../controller/profile-controller.js";

const profileRouter = express.Router();

profileRouter.patch("/password", authMiddleware, authorizeRoles(["OWNER", "KARYAWAN"]), updatePasswordController);
profileRouter.patch("/", authMiddleware, authorizeRoles("OWNER"), updateProfileController);

export { profileRouter };
