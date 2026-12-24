import express from "express";
import {
    registerOwnerController,
    loginController,
    refreshTokenController
} from "../controller/auth-controller.js";

const authRouter = express.Router();

authRouter.post("/register/owner", registerOwnerController);
authRouter.post("/login", loginController);
authRouter.post("/refresh-token", refreshTokenController);

export { authRouter };
