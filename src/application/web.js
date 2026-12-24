import express from "express";
import { apiRouter } from "../routes/api.js";
import { errorMiddleware } from "../middleware/error-middleware.js";

export const web = express();

web.use(express.json());

// Pendaftaran route aplikasi
web.use("/v1", apiRouter);

// Error handling middleware
web.use(errorMiddleware);
