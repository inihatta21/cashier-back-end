import Joi from "joi";

const BUSINESS_CATEGORIES = ["MAKANAN_CAFFE", "FARMASI", "TOKO", "PAKAIAN"];

const registerBusinessSchema = Joi.object({
    owner_id: Joi.string().trim().min(1).optional(),
    business_name: Joi.string().trim().min(1).required().messages({
        "string.empty": "Nama bisnis wajib diisi.",
        "string.min": "Nama bisnis wajib diisi.",
        "string.base": "Nama bisnis tidak valid.",
        "any.required": "Nama bisnis wajib diisi."
    }),
    location: Joi.string().trim().min(1).required().messages({
        "string.empty": "Lokasi bisnis wajib diisi.",
        "string.min": "Lokasi bisnis wajib diisi.",
        "string.base": "Lokasi bisnis tidak valid.",
        "any.required": "Lokasi bisnis wajib diisi."
    }),
    category: Joi.string().valid(...BUSINESS_CATEGORIES).required().messages({
        "any.only": "Pilihan jenis usaha tidak valid.",
        "string.empty": "Pilihan jenis usaha tidak valid.",
        "string.base": "Pilihan jenis usaha tidak valid.",
        "any.required": "Pilihan jenis usaha wajib diisi."
    })
}).messages({
    "object.unknown": "Data yang dimasukkan tidak valid."
});

const registerBusinessResponseSchema = Joi.object({
    business_id: Joi.string().trim().min(1).required(),
    business_name: Joi.string().trim().min(1).required(),
    location: Joi.string().trim().min(1).required(),
    category: Joi.string().valid(...BUSINESS_CATEGORIES).required()
});

export { registerBusinessSchema, registerBusinessResponseSchema };
