import bcrypt from "bcrypt";
import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import { createEmployeeBodySchema, createEmployeeResponseSchema, getEmployeesResponseSchema, updateEmployeeBodySchema, updateEmployeeResponseSchema, deleteEmployeeParamsSchema } from "../validation/employee-validation.js";

const validateOwner = (user) => {
    const ownerId = user?.user_id;
    const businessId = user?.businesses_id;
    const role = user?.role;
    if (!ownerId || !businessId || !role) {
        throw new ResponseError(401, "Unauthorization. Akses ditolak atau sesi login tidak valid.", "UNAUTHORIZED");
    }
    if (role !== "OWNER") {
        throw new ResponseError(403, "Anda tidak memiliki izin untuk mengakses data karyawan.", "FORBIDDEN_ACCESS");
    }
    return { ownerId, businessId };
};

const getEmployees = async (user) => {
    const { ownerId, businessId } = validateOwner(user);

    const rows = await db.orm.public.UserEmployee
        .where({ ownerId, businessId })
        .all();

    if (rows.length === 0) {
        throw new ResponseError(404, "Data karyawan tidak ditemukan.", "NOT_FOUND");
    }
    const data = rows.map((emp) => ({
        id: emp.id,
        full_name: emp.fullName,
        id_employees: emp.idEmployees,
        phone_number: emp.phoneNumber
    }));

    return validate(
        getEmployeesResponseSchema,
        data,
        "Data response daftar karyawan tidak valid."
    );
};

const createEmployee = async (body, user) => {
    const { ownerId, businessId } = validateOwner(user);
    const payload = validate(createEmployeeBodySchema, body, "Mohon lengkapi semua data karyawan dengan benar.");
    const employees = db.orm.public.UserEmployee;
    const existing = await employees.where({ idEmployees: payload.id_employees }).first();
    if (existing) {
        throw new ResponseError(409, "Email atau ID karyawan sudah digunakan pada akun lain.", "EMAIL_ALREADY_EXISTS");
    }
    const password = await bcrypt.hash(payload.password, 10);
    const created = await employees.create({
        ownerId,
        businessId,
        idEmployees: payload.id_employees,
        fullName: payload.full_name,
        phoneNumber: payload.phone_number,
        password
    });
    return validate(createEmployeeResponseSchema, {
        id: created.id,
        business_id: created.businessId,
        full_name: created.fullName,
        id_employees: created.idEmployees,
        phone_number: created.phoneNumber
    }, "Data response karyawan tidak valid.");
};

const updateEmployee = async (employeeId, body, user) => {
    const { ownerId, businessId } = validateOwner(user);
    const payload = validate(updateEmployeeBodySchema, body, "Mohon lengkapi semua data karyawan dengan benar.");
    const employees = db.orm.public.UserEmployee;
    const where = { id: employeeId, ownerId, businessId };
    const existing = await employees.where(where).first();
    if (!existing) {
        throw new ResponseError(404, "Data karyawan tidak ditemukan.", "EMPLOYEE_NOT_FOUND");
    }
    const password = await bcrypt.hash(payload.password, 10);
    const updated = await employees.where(where).update({
        fullName: payload.full_name,
        phoneNumber: payload.phone_number,
        password
    });
    const employee = updated ?? {
        ...existing,
        fullName: payload.full_name,
        phoneNumber: payload.phone_number
    };
    return validate(updateEmployeeResponseSchema, {
        id: employee.id ?? employeeId,
        full_name: employee.fullName,
        id_employees: employee.idEmployees,
        phone_number: employee.phoneNumber
    }, "Data response karyawan tidak valid.");
};

const deleteEmployee = async (params, user) => {
    const ownerId = user?.user_id;
    const businessId = user?.businesses_id;
    const role = user?.role;
    if (!ownerId || !businessId || !role) {
        throw new ResponseError(401, "Unauthorization. Akses ditolak atau sesi login tidak valid.", "UNAUTHORIZED");
    }
    if (role !== "OWNER") {
        throw new ResponseError(403, "Hanya Owner yang dapat menghapus data karyawan.", "FORBIDDEN_ACCESS");
    }
    const { employee_id: employeeId } = validate(deleteEmployeeParamsSchema, params, "Parameter karyawan tidak valid.");
    const employees = db.orm.public.UserEmployee;
    const where = { id: employeeId, ownerId, businessId };
    const employee = await employees.where(where).first();
    if (!employee) {
        throw new ResponseError(404, "Data karyawan tidak ditemukan.", "EMPLOYEE_NOT_FOUND");
    }
    await employees.where(where).delete();
};

export default { getEmployees, createEmployee, updateEmployee, deleteEmployee };
