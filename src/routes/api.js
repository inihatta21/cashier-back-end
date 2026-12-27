import express from "express";
import { authRouter } from "./auth-routes.js";
import { businessRouter } from "./business-routes.js";
import { dashboardRouter } from "./dashboard-routes.js";
import { employeeRouter } from "./employee-routes.js";
import { transactionRouter } from "./transaction-routes.js";
import { profileRouter } from "./profile-routes.js";
import { supportRouter } from "./support-routes.js";

const apiRouter = express.Router();

apiRouter.get("/health", (req, res) => {
    res.status(200).json({
        status: "success",
        message: "Server is running."
    });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/businesses", businessRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/employees", employeeRouter);
apiRouter.use("/transactions", transactionRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/support", supportRouter);

export { apiRouter };
