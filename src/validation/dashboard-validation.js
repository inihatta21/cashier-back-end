import Joi from "joi";

const dashboardSummaryQuerySchema = Joi.object({
    date: Joi.string()
        .pattern(/^\d{4}-\d{2}-\d{2}$/)
        .required()
        .messages({
            "string.pattern.base": "Format tanggal harus YYYY-MM-DD.",
            "string.empty": "Format tanggal harus YYYY-MM-DD.",
            "string.base": "Format tanggal harus YYYY-MM-DD.",
            "any.required": "Format tanggal harus YYYY-MM-DD."
        })
}).messages({
    "object.unknown": "Query parameter tidak valid."
});

const dashboardSummaryResponseSchema = Joi.object({
    date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
    sales_summary: Joi.object({
        total_transactions: Joi.number().integer().min(0).required(),
        total_revenue: Joi.number().min(0).required()
    }).required()
});

export { dashboardSummaryQuerySchema, dashboardSummaryResponseSchema };
