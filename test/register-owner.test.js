import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";

const ownerCollection = db.orm.public.UserOwner;
const validRequest = {
    full_name: "Marco",
    email: "Marco026@gmail.com",
    phone_number: "081234567890",
    password: "password-123"
};

const originalJwtSecret = process.env.JWT_SECRET;

afterEach(() => {
    jest.restoreAllMocks();
    if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
    } else {
        process.env.JWT_SECRET = originalJwtSecret;
    }
});

describe("POST /v1/auth/register/owner", () => {
    it("validates the registration payload and returns the documented errors", async () => {
        const response = await request(web)
            .post("/v1/auth/register/owner")
            .send({ ...validRequest, email: "invalid", password: "short" });

        expect(response.status).toBe(422);
        expect(response.body).toEqual({
            status: "error",
            code: "VALIDATION_ERROR",
            message: "Periksa kembali data pendaftaran Anda.",
            errors: {
                email: [
                    "Format email tidak valid.",
                    "Email harus diakhiri dengan @gmail.com."
                ],
                password: ["Password minimal 8 karakter."]
            }
        });
    });

    it("rejects email addresses that do not end with @gmail.com", async () => {
        const response = await request(web)
            .post("/v1/auth/register/owner")
            .send({ ...validRequest, email: "marco@example.com" });

        expect(response.status).toBe(422);
        expect(response.body.errors.email).toEqual([
            "Email harus diakhiri dengan @gmail.com."
        ]);
    });

    it("returns 400 for malformed JSON", async () => {
        const response = await request(web)
            .post("/v1/auth/register/owner")
            .set("Content-Type", "application/json")
            .send("{ invalid");

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            status: "error",
            code: "INVALID_INPUT",
            message: "Data yang dimasukkan tidak valid"
        });
    });

    it("creates the owner with a bcrypt password and does not return a token", async () => {
        const owner = {
            id: "owner-123",
            fullName: "Marco",
            email: "marco026@gmail.com"
        };
        const first = jest.fn().mockResolvedValue(null);
        const create = jest.fn().mockResolvedValue(owner);
        jest.spyOn(ownerCollection, "where").mockReturnValue({ first });
        jest.spyOn(ownerCollection, "create").mockImplementation(create);

        const response = await request(web)
            .post("/v1/auth/register/owner")
            .send(validRequest);

        expect(response.status).toBe(201);
        expect(response.body).toEqual({
            status: "success",
            message: "Registrasi owner berhasil.",
            data: {
                user_id: owner.id,
                full_name: owner.fullName,
                email: owner.email,
                role: "OWNER"
            }
        });
        expect(response.body.data).not.toHaveProperty("access_token");

        const createInput = create.mock.calls[0][0];
        expect(createInput.email).toBe("marco026@gmail.com");
        expect(createInput.employeeCode).toMatch(/^\d{8}$/);
        expect(await bcrypt.compare(validRequest.password, createInput.password)).toBe(true);
        expect(response.body.data).not.toHaveProperty("password");
    });

    it("returns 409 when the email is already registered", async () => {
        jest.spyOn(ownerCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "owner-123" })
        });
        const create = jest.spyOn(ownerCollection, "create");

        const response = await request(web)
            .post("/v1/auth/register/owner")
            .send(validRequest);

        expect(response.status).toBe(409);
        expect(response.body).toEqual({
            status: "error",
            code: "EMAIL_ALREADY_EXISTS",
            message: "Email sudah terdaftar. Silakan login."
        });
        expect(create).not.toHaveBeenCalled();
    });
});
