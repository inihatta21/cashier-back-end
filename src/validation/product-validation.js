import Joi from "joi";

const productSchemaParamsSchema = Joi.object({
    business_id: Joi.string().trim().min(1).required().messages({
        "string.empty": "Business ID tidak valid.",
        "string.min": "Business ID tidak valid.",
        "any.required": "Business ID wajib diisi."
    })
});

const fieldSchema = Joi.object({
    key: Joi.string().min(1).required(),
    label: Joi.string().min(1).required(),
    type: Joi.string().valid("string", "number", "integer", "boolean", "date").required(),
    required: Joi.boolean().required()
});

const productSchemaResponseSchema = Joi.object({
    category: Joi.string().min(1).required(),
    core_fields: Joi.array().items(fieldSchema).required(),
    custom_fields: Joi.array().items(fieldSchema).required()
});

const customFieldInputSchema = Joi.object({
    key: Joi.string().trim().pattern(/^[a-zA-Z0-9_]+$/).required().messages({
        "string.pattern.base": "Key kolom wajib diisi dan hanya boleh berisi huruf, angka, atau underscore.",
        "string.empty": "Key kolom wajib diisi dan hanya boleh berisi huruf, angka, atau underscore.",
        "any.required": "Key kolom wajib diisi dan hanya boleh berisi huruf, angka, atau underscore."
    }),
    label: Joi.string().trim().min(1).required().messages({
        "string.empty": "Label kolom wajib diisi.",
        "any.required": "Label kolom wajib diisi."
    }),
    type: Joi.string().valid("string", "number", "integer", "boolean", "date").required().messages({
        "any.only": "Tipe data harus berupa string, number, integer, boolean, atau date.",
        "any.required": "Tipe data harus berupa string, number, integer, boolean, atau date."
    }),
    required: Joi.boolean().required().messages({
        "boolean.base": "Status required harus berupa boolean.",
        "any.required": "Status required wajib diisi."
    })
});

const customFieldsBodySchema = Joi.object({
    custom_fields: Joi.array().items(customFieldInputSchema).min(1).required().messages({
        "array.base": "custom_fields harus berupa array.",
        "array.min": "custom_fields minimal berisi 1 kolom.",
        "any.required": "custom_fields wajib diisi."
    })
});

const customFieldsResponseSchema = Joi.object({
    custom_fields: Joi.array().items(fieldSchema).required()
});

const getProductsQuerySchema = Joi.object({
    search: Joi.string().trim().allow("").optional(),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    stock_status: Joi.string()
        .valid("ALL", "AVAILABLE", "LOW_STOCK", "OUT_OF_STOCK")
        .optional()
        .messages({
            "any.only": "Nilai harus salah satu dari: ALL, AVAILABLE, LOW_STOCK, OUT_OF_STOCK."
        })
}).messages({
    "object.unknown": "Parameter query tidak valid."
});

const productItemSchema = Joi.object({
    id: Joi.string().min(1).required(),
    business_id: Joi.string().min(1).required(),
    product_code: Joi.string().min(1).required(),
    name: Joi.string().min(1).required(),
    stock: Joi.number().integer().min(0).required(),
    price: Joi.number().min(0).required(),
    custom_attributes: Joi.object().allow(null)
});

const getProductsResponseSchema = Joi.object({
    data: Joi.array().items(productItemSchema).required(),
    meta: Joi.object({
        current_page: Joi.number().integer().min(1).required(),
        total_pages: Joi.number().integer().min(0).required(),
        total_items: Joi.number().integer().min(0).required()
    }).required()
});

const createProductBodySchema = Joi.object({
    product_code: Joi.string().trim().min(1).required().messages({
        "string.empty": "ID/Kode produk wajib diisi.",
        "string.min": "ID/Kode produk wajib diisi.",
        "any.required": "ID/Kode produk wajib diisi."
    }),
    name: Joi.string().trim().min(1).required().messages({
        "string.empty": "Nama produk wajib diisi.",
        "string.min": "Nama produk wajib diisi.",
        "any.required": "Nama produk wajib diisi."
    }),
    stock: Joi.number().integer().min(0).required().messages({
        "number.base": "Stok harus berupa bilangan bulat.",
        "number.integer": "Stok harus berupa bilangan bulat.",
        "number.min": "Stok tidak boleh negatif.",
        "any.required": "Stok wajib diisi."
    }),
    price: Joi.number().min(0).required().messages({
        "number.base": "Harga harus berupa angka dan tidak boleh negatif.",
        "number.min": "Harga harus berupa angka dan tidak boleh negatif.",
        "any.required": "Harga wajib diisi."
    }),
    custom_attributes: Joi.object({
        expired_date: Joi.string()
            .pattern(/^\d{4}-\d{2}-\d{2}$/)
            .messages({
                "string.pattern.base": "Format tanggal harus YYYY-MM-DD."
            })
    })
        .unknown(true)
        .default({})
}).messages({
    "object.unknown": "Data yang dimasukkan tidak valid."
});

const productIdParamsSchema = Joi.object({
    business_id: Joi.string().trim().min(1).required().messages({
        "string.empty": "Business ID tidak valid.",
        "string.min": "Business ID tidak valid.",
        "any.required": "Business ID wajib diisi."
    }),
    product_id: Joi.string().trim().min(1).required().messages({
        "string.empty": "Product ID tidak valid.",
        "string.min": "Product ID tidak valid.",
        "any.required": "Product ID wajib diisi."
    })
});

export {
    productSchemaParamsSchema,
    productSchemaResponseSchema,
    customFieldsBodySchema,
    customFieldsResponseSchema,
    getProductsQuerySchema,
    productItemSchema,
    getProductsResponseSchema,
    createProductBodySchema,
    productIdParamsSchema
};
