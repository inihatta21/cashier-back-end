import Joi from "joi";
import { validate } from "./validation.js";

const successSchema = Joi.object({
    status: Joi.string().valid("success").required(),
    message: Joi.string().required()
});

export const successResponse = message =>
    validate(successSchema, { status: "success", message }, "Respons sukses tidak valid.");
