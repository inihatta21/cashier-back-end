import Joi from "joi";

const transactionExportQuerySchema = Joi.object({
    date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
    format: Joi.string().required()
});

const transactionExportFileSchema = Joi.object({
    file_name: Joi.string().required(),
    mime_type: Joi.string().valid("text/csv", "application/pdf").required(),
    content: Joi.binary().required()
});

export { transactionExportQuerySchema, transactionExportFileSchema };
