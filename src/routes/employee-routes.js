import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { getEmployeesController, createEmployeeController, updateEmployeeController, deleteEmployeeController } from "../controller/employee-controller.js";

const employeeRouter = express.Router();

employeeRouter.get("/", authMiddleware, getEmployeesController);
employeeRouter.post("/", authMiddleware, createEmployeeController);
employeeRouter.put("/:employee_id", authMiddleware, updateEmployeeController);
employeeRouter.delete("/:employee_id", authMiddleware, deleteEmployeeController);

export { employeeRouter };
