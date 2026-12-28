import { successResponse } from "../validation/success-response.js";
import employeeService from "../service/employee-service.js";

const getEmployeesController = async (req, res, next) => {
    try {
        const result = await employeeService.getEmployees(req.user);
        return res.status(200).json({
            status: "success",
            message: "Ambil data karyawan berhasil.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const createEmployeeController = async (req, res, next) => {
    try {
        const result = await employeeService.createEmployee(req.body, req.user);
        return res.status(201).json({ status: "success", message: "Karyawan berhasil ditambahkan.", data: result });
    } catch (error) {
        return next(error);
    }
};

const updateEmployeeController = async (req, res, next) => {
    try {
        const result = await employeeService.updateEmployee(req.params.employee_id, req.body, req.user);
        return res.status(200).json({
            status: "success",
            code: "UPDATE_EMPLOYEE_SUCCESS",
            message: "Update data employee success",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const deleteEmployeeController = async (req, res, next) => {
    try {
        await employeeService.deleteEmployee(req.params, req.user);
        return res.status(200).json(successResponse("Data karyawan berhasil dihapus."));
    } catch (error) {
        return next(error);
    }
};

export { getEmployeesController, createEmployeeController, updateEmployeeController, deleteEmployeeController };
