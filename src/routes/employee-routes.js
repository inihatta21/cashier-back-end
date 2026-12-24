import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { authorizeRoles } from "../middleware/role-middleware.js";
import { getEmployeesController, createEmployeeController, updateEmployeeController, deleteEmployeeController } from "../controller/employee-controller.js";

const employeeRouter = express.Router();

employeeRouter.get("/", authMiddleware, authorizeRoles("OWNER", "Anda tidak memiliki izin untuk mengakses data karyawan."), getEmployeesController);
employeeRouter.post("/", authMiddleware, authorizeRoles("OWNER", "Anda tidak memiliki izin untuk mengakses data karyawan."), createEmployeeController);
employeeRouter.put("/:employee_id", authMiddleware, authorizeRoles("OWNER", "Anda tidak memiliki izin untuk mengakses data karyawan."), updateEmployeeController);
employeeRouter.delete("/:employee_id", authMiddleware, authorizeRoles("OWNER", "Hanya Owner yang dapat menghapus data karyawan."), deleteEmployeeController);

export { employeeRouter };
