import Joi from "joi";

const updateProfileBodySchema = Joi.object({
    full_name: Joi.string().trim().min(1).required(),
    email: Joi.string().trim().lowercase().email().required(),
    phone_number: Joi.string().trim().pattern(/^\+?[0-9]{8,15}$/).required()
});

const updateProfileResponseSchema = Joi.object({
    id: Joi.string().required(),
    full_name: Joi.string().required(),
    email: Joi.string().email().required(),
    phone_number: Joi.string().required()
});

const updateCurrentBusinessBodySchema = Joi.object({
    business_name: Joi.string().trim().min(1).required(),
    location: Joi.string().trim().min(1).required()
});

const updateCurrentBusinessResponseSchema = Joi.object({
    business_id: Joi.string().required(),
    business_name: Joi.string().required(),
    location: Joi.string().required()
});

const updatePasswordBodySchema = Joi.object({
    current_password: Joi.string().min(1).required(),
    new_password: Joi.string().min(8).required()
});

const updatePasswordResponseSchema = Joi.object({
    message: Joi.string().valid("Password berhasil diubah.").required()
});

export {
    updateProfileBodySchema,
    updateProfileResponseSchema,
    updateCurrentBusinessBodySchema,
    updateCurrentBusinessResponseSchema,
    updatePasswordBodySchema,
    updatePasswordResponseSchema
};
