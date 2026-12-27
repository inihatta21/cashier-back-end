import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { authorizeRoles } from "../middleware/role-middleware.js";
import { createTransactionController } from "../controller/transaction-controller.js";
import { getTransactionHistoryController } from "../controller/transaction-history-controller.js";
import { getTransactionDetailController } from "../controller/transaction-detail-controller.js";
import { exportAccountingReportController } from "../controller/transaction-export-controller.js";

const transactionRouter = express.Router();

transactionRouter.post("/", authMiddleware, authorizeRoles(["OWNER", "KARYAWAN"]), createTransactionController);
transactionRouter.get("/", authMiddleware, authorizeRoles(["OWNER", "KARYAWAN"]), getTransactionHistoryController);
transactionRouter.get("/export", authMiddleware, authorizeRoles("OWNER"), exportAccountingReportController);
transactionRouter.get("/:transaction_id", authMiddleware, authorizeRoles(["OWNER", "KARYAWAN"]), getTransactionDetailController);

export { transactionRouter };
