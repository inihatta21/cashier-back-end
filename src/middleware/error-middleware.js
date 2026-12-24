import Joi from "joi";
import { ResponseError } from "../error/error.js";
import { logger } from "../application/logging.js";

const errorMiddleware = async (err, req, res, next) => {
    if (!err) {
        return next();
    }

    if (err instanceof ResponseError) {
        const body = {
            status: "error",
            message: err.message
        };

        if (err.code) body.code = err.code;
        if (err.errors) body.errors = err.errors;

        return res.status(err.status).json(body);
    }

    if (err instanceof Joi.ValidationError) {
        return res.status(422).json({
            status: "error",
            code: "VALIDATION_ERROR",
            message: err.message
        });
    }

    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            status: "error",
            code: "INVALID_INPUT",
            message: "Data yang dimasukkan tidak valid"
        });
    }

    logger.error(err.message, { stack: err.stack });

    return res.status(500).json({
        status: "error",
        code: "INTERNAL_SERVER_ERROR",
        message: "Terjadi kesalahan pada server."
    });
};

export { errorMiddleware };
