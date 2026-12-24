import Joi from "joi";

const createTransactionBodySchema = Joi.object({
    items: Joi.array().items(Joi.object({
        product_id: Joi.string().trim().min(1).required(),
        quantity: Joi.number().integer().min(1).required()
    })).min(0).required(),
    payment_method: Joi.string().valid("CASH", "QRIS", "TRANSFER", "DEBIT", "CREDIT").required()
});

const createTransactionResponseSchema = Joi.object({
    transaction_id: Joi.string().required(),
    transaction_code: Joi.string().required(),
    total_amount: Joi.number().integer().min(0).required(),
    created_at: Joi.date().iso().required()
});

export { createTransactionBodySchema, createTransactionResponseSchema };
