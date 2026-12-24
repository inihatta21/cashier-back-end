import { ResponseError } from "../error/error.js";

const validate = (schema, request, message) => {
    const result = schema.validate(request, {
        abortEarly: false,
        allowUnknown: false
    });

    if (result.error) {
        const errors = {};
        for (const detail of result.error.details) {
            const key = detail.path.join(".") || "body";
            if (!errors[key]) {
                errors[key] = [];
            }
            errors[key].push(detail.message);
        }

        throw new ResponseError(
            422,
            message ?? result.error.message,
            "VALIDATION_ERROR",
            errors
        );
    }

    return result.value;
};

export { validate };
