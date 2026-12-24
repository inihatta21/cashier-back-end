import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { createTransactionController } from "../controller/transaction-controller.js";
import { getTransactionHistoryController } from "../controller/transaction-history-controller.js";
import { getTransactionDetailController } from "../controller/transaction-detail-controller.js";
import { exportAccountingReportController } from "../controller/transaction-export-controller.js";

const transactionRouter = express.Router();

transactionRouter.post("/", authMiddleware, createTransactionController);
transactionRouter.get("/", authMiddleware, getTransactionHistoryController);
transactionRouter.get("/export", authMiddleware, exportAccountingReportController);
transactionRouter.get("/:transaction_id", authMiddleware, getTransactionDetailController);

export { transactionRouter };
