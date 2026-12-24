export class ResponseError extends Error {
    constructor(status, message, code = null, errors = null) {
        super(message);
        this.name = "ResponseError";
        this.status = status;
        if (code) this.code = code;
        if (errors) this.errors = errors;
    }
}
