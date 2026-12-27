import express from "express";
import { apiRouter } from "../routes/api.js";
import { errorMiddleware } from "../middleware/error-middleware.js";
import cors from "cors"

export const web = express();

web.use(express.json());

web.use(cors({
  origin: /^http:\/\/localhost(:\d+)?$/,
  credentials: true
}));

// Pendaftaran route aplikasi
web.use("/v1", apiRouter);

// Error handling middleware
web.use(errorMiddleware);
