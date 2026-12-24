import Joi from "joi";

const transactionDetailParamsSchema = Joi.object({
    transaction_id: Joi.string().trim().min(1).required()
});

const transactionDetailResponseSchema = Joi.object({
    transaction_id: Joi.string().required(),
    transaction_code: Joi.string().required(),
    cashier_name: Joi.string().required(),
    payment_method: Joi.string().required(),
    total_amount: Joi.number().integer().min(0).required(),
    created_at: Joi.date().iso().required(),
    items: Joi.array().items(Joi.object({
        product_id: Joi.string().required(),
        name: Joi.string().required(),
        unit_price: Joi.number().integer().min(0).required(),
        quantity: Joi.number().integer().min(1).required(),
        subtotal: Joi.number().integer().min(0).required()
    })).required()
});

export { transactionDetailParamsSchema, transactionDetailResponseSchema };
