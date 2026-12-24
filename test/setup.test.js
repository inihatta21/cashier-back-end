import request from "supertest";
import Joi from "joi";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { logger } from "../src/application/logging.js";
import { contract, db } from "../src/application/database.js";
import { ResponseError } from "../src/error/error.js";
import { validate } from "../src/validation/validation.js";

describe("Project Setup Verification", () => {
    it("should respond 200 on GET /v1/health via supertest", async () => {
        const res = await request(web).get("/v1/health");
        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            status: "success",
            message: "Server is running."
        });
    });

    it("should instantiate ResponseError extending Error with status and message", () => {
        const err = new ResponseError(404, "Data tidak ditemukan.");
        expect(err).toBeInstanceOf(Error);
        expect(err).toBeInstanceOf(ResponseError);
        expect(err.status).toBe(404);
        expect(err.message).toBe("Data tidak ditemukan.");
    });

    it("should validate request using Joi and throw ResponseError(422) on invalid input", () => {
        const schema = Joi.object({
            email: Joi.string().email().required()
        });

        expect(validate(schema, { email: "marco@example.com" })).toEqual({
            email: "marco@example.com"
        });

        expect(() => validate(schema, { email: "invalid" })).toThrow(ResponseError);
    });

    it("should sign and verify JWT token", () => {
        const token = jwt.sign({ user_id: "usr_001", role: "OWNER" }, "test-secret", {
            expiresIn: "1h"
        });
        const decoded = jwt.verify(token, "test-secret");
        expect(decoded.user_id).toBe("usr_001");
        expect(decoded.role).toBe("OWNER");
    });

    it("should configure Winston logger and Prisma v8 Postgres client", () => {
        expect(logger).toBeDefined();
        expect(typeof logger.info).toBe("function");
        expect(contract).toBeDefined();
        expect(db).toBeDefined();
        expect(db.orm).toBeDefined();
        expect(typeof db.connect).toBe("function");
    });
});
