import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { authorizeRoles } from "../middleware/role-middleware.js";
import { getDashboardSummaryController } from "../controller/dashboard-controller.js";

const dashboardRouter = express.Router();

dashboardRouter.get("/summary", authMiddleware, authorizeRoles(["OWNER", "KARYAWAN"]), getDashboardSummaryController);

export { dashboardRouter };
