import Joi from "joi";

const transactionHistoryQuerySchema = Joi.object({
    date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional(),
    start_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
    end_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
}).and("start_date", "end_date").nand("date", "start_date");

const transactionHistoryResponseSchema = Joi.object({
    summary: Joi.object({
        total_revenue: Joi.number().integer().min(0).required(),
        total_transactions: Joi.number().integer().min(0).required(),
        net_income: Joi.number().integer().min(0).required()
    }).required(),
    data: Joi.array().items(Joi.object({
        id: Joi.string().required(),
        transaction_code: Joi.string().required(),
        items_summary: Joi.string().required(),
        total_amount: Joi.number().integer().min(0).required(),
        time: Joi.string().pattern(/^\d{2}:\d{2}$/).required(),
        created_at: Joi.date().iso().required()
    })).required()
});

export { transactionHistoryQuerySchema, transactionHistoryResponseSchema };
