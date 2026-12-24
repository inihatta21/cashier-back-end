import Joi from "joi";

const registerOwnerSchema = Joi.object({
    full_name: Joi.string().trim().min(1).required().messages({
        "string.empty": "Nama lengkap wajib diisi.",
        "string.min": "Nama lengkap wajib diisi.",
        "string.base": "Nama lengkap tidak valid.",
        "any.required": "Nama lengkap wajib diisi."
    }),
    email: Joi.string().trim().lowercase().email().pattern(/@gmail\.com$/).required().messages({
        "string.email": "Format email tidak valid.",
        "string.pattern.base": "Email harus diakhiri dengan @gmail.com.",
        "string.empty": "Email wajib diisi.",
        "string.base": "Format email tidak valid.",
        "any.required": "Email wajib diisi."
    }),
    phone_number: Joi.string().trim().pattern(/^\+?[0-9]{8,15}$/).required().messages({
        "string.pattern.base": "Nomor handphone tidak valid.",
        "string.empty": "Nomor handphone wajib diisi.",
        "string.base": "Nomor handphone tidak valid.",
        "any.required": "Nomor handphone wajib diisi."
    }),
    password: Joi.string().min(8).required().messages({
        "string.min": "Password minimal 8 karakter.",
        "string.empty": "Password wajib diisi.",
        "string.base": "Password tidak valid.",
        "any.required": "Password wajib diisi."
    })
}).messages({
    "object.unknown": "Data yang dimasukkan tidak valid."
});

const registerOwnerResponseSchema = Joi.object({
    user_id: Joi.string().trim().min(1).required(),
    full_name: Joi.string().trim().min(1).required(),
    email: Joi.string().trim().lowercase().email().required().pattern(/@gmail\.com$/),
    role: Joi.string().valid("OWNER").required()
});

const loginSchema = Joi.object({
    email: Joi.string().trim().min(1).required().messages({
        "string.empty": "Email wajib diisi.",
        "string.base": "Format email tidak valid.",
        "any.required": "Email wajib diisi."
    }),
    password: Joi.string().min(1).required().messages({
        "string.empty": "Password wajib diisi.",
        "string.base": "Password tidak valid.",
        "any.required": "Password wajib diisi."
    }),
    role: Joi.string().valid("OWNER", "KARYAWAN").required().messages({
        "any.only": "Role harus OWNER atau KARYAWAN.",
        "string.empty": "Role wajib diisi.",
        "any.required": "Role wajib diisi."
    })
}).messages({
    "object.unknown": "Data yang dimasukkan tidak valid."
});

const loginResponseSchema = Joi.object({
    access_token: Joi.string().min(1).required(),
    user: Joi.object({
        id: Joi.string().min(1).required(),
        employee_code: Joi.string().allow(null, "").required(),
        full_name: Joi.string().min(1).required(),
        avatar_url: Joi.string().allow(null, ""),
        business: Joi.object({
            id: Joi.string().min(1),
            name: Joi.string().min(1),
            category: Joi.string().min(1)
        }).required()
    }).required()
});

const refreshTokenResponseSchema = Joi.object({
    access_token: Joi.string().min(1).required()
});

export {
    registerOwnerSchema,
    registerOwnerResponseSchema,
    loginSchema,
    loginResponseSchema,
    refreshTokenResponseSchema
};
