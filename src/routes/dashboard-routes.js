import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { getDashboardSummaryController } from "../controller/dashboard-controller.js";

const dashboardRouter = express.Router();

dashboardRouter.get("/summary", authMiddleware, getDashboardSummaryController);

export { dashboardRouter };
