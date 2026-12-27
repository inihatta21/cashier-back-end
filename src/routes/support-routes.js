import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { createSupportTicketController } from "../controller/support-controller.js";

const supportRouter = express.Router();

supportRouter.post("/tickets", authMiddleware, createSupportTicketController);

export { supportRouter };
