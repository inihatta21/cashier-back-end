import Joi from "joi";

const employeeItemSchema = Joi.object({
    id: Joi.string().min(1).required(),
    full_name: Joi.string().min(1).required(),
    id_employees: Joi.string().min(1).required(),
    phone_number: Joi.string().min(1).required()
});

const getEmployeesResponseSchema = Joi.array().items(employeeItemSchema).required();

const createEmployeeBodySchema = Joi.object({
    full_name: Joi.string().trim().min(1).required().messages({
        "string.empty": "Nama karyawan wajib diisi.",
        "any.required": "Nama karyawan wajib diisi."
    }),
    id_employees: Joi.string().trim().min(1).required().messages({
        "string.empty": "ID karyawan wajib diisi.",
        "any.required": "ID karyawan wajib diisi."
    }),
    phone_number: Joi.string().pattern(/^\+?[0-9]{8,15}$/).required().messages({
        "string.pattern.base": "Nomor handphone tidak valid.",
        "string.empty": "Nomor handphone tidak valid.",
        "any.required": "Nomor handphone tidak valid."
    }),
    password: Joi.string().min(8).required().messages({
        "string.min": "Password minimal 8 karakter.",
        "string.empty": "Password minimal 8 karakter.",
        "any.required": "Password minimal 8 karakter."
    })
});

const createEmployeeResponseSchema = Joi.object({
    id: Joi.string().required(),
    business_id: Joi.string().required(),
    full_name: Joi.string().required(),
    id_employees: Joi.string().required(),
    phone_number: Joi.string().required()
});

const updateEmployeeBodySchema = Joi.object({
    full_name: Joi.string().trim().min(1).required().messages({
        "string.empty": "Nama karyawan wajib diisi.",
        "any.required": "Nama karyawan wajib diisi."
    }),
    phone_number: Joi.string().pattern(/^\+?[0-9]{8,15}$/).required().messages({
        "string.pattern.base": "Nomor handphone tidak valid.",
        "string.empty": "Nomor handphone tidak valid.",
        "any.required": "Nomor handphone tidak valid."
    }),
    password: Joi.string().min(8).required().messages({
        "string.min": "Password minimal 8 karakter.",
        "string.empty": "Password minimal 8 karakter.",
        "any.required": "Password minimal 8 karakter."
    })
});

const updateEmployeeResponseSchema = Joi.object({
    id: Joi.string().required(),
    full_name: Joi.string().required(),
    id_employees: Joi.string().required(),
    phone_number: Joi.string().required()
});

const deleteEmployeeParamsSchema = Joi.object({
    employee_id: Joi.string().trim().min(1).required().messages({
        "string.empty": "ID karyawan wajib diisi.",
        "any.required": "ID karyawan wajib diisi."
    })
});

export { employeeItemSchema, getEmployeesResponseSchema, createEmployeeBodySchema, createEmployeeResponseSchema, updateEmployeeBodySchema, updateEmployeeResponseSchema, deleteEmployeeParamsSchema };
