import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";

const ownerCollection = db.orm.public.UserOwner;
const businessCollection = db.orm.public.Business;
const employeeCollection = db.orm.public.UserEmployee;
const originalJwtSecret = process.env.JWT_SECRET;
const ownerId = "usr_owner_001";
const businessId = "biz_98765";

const createAccessToken = (role = "OWNER") => jwt.sign(
    { role, user_id: ownerId, businesses_id: businessId },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
);

beforeEach(() => {
    process.env.JWT_SECRET = "test-secret";
});

afterEach(() => {
    jest.restoreAllMocks();
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
});

const authorized = (method, path, role = "OWNER") => request(web)
    [method](path)
    .set("Authorization", `Bearer ${createAccessToken(role)}`)
    .set("Cookie", ["refresh_token=signed-token"]);

describe("PATCH /v1/profile", () => {
    const body = {
        full_name: "Marco Updated",
        email: "marco.updated@gmail.com",
        phone_number: "081234567890"
    };

    it("updates owner profile and returns public fields", async () => {
        const updated = { id: ownerId, fullName: body.full_name, email: body.email, phoneNumber: body.phone_number };
        const first = jest.fn()
            .mockResolvedValueOnce({ id: ownerId })
            .mockResolvedValueOnce(null);
        const update = jest.fn().mockResolvedValue(updated);
        jest.spyOn(ownerCollection, "where").mockReturnValue({ first, update });

        const response = await authorized("patch", "/v1/profile").send(body);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Profil berhasil diperbarui.",
            data: {
                id: ownerId,
                full_name: body.full_name,
                email: body.email,
                phone_number: body.phone_number
            }
        });
        expect(update).toHaveBeenCalledWith({
            fullName: body.full_name,
            email: body.email,
            phoneNumber: body.phone_number
        });
    });

    it("validates the profile body", async () => {
        const response = await authorized("patch", "/v1/profile").send({ ...body, email: "bad-email" });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe("VALIDATION_ERROR");
    });

    it("returns 409 when the email belongs to another account", async () => {
        const first = jest.fn()
            .mockResolvedValueOnce({ id: ownerId })
            .mockResolvedValueOnce({ id: "usr_other" });
        const update = jest.fn();
        jest.spyOn(ownerCollection, "where").mockReturnValue({ first, update });

        const response = await authorized("patch", "/v1/profile").send(body);

        expect(response.status).toBe(409);
        expect(response.body).toEqual({
            status: "error",
            code: "EMAIL_ALREADY_EXISTS",
            message: "Email tersebut sudah digunakan oleh pengguna lain."
        });
        expect(update).not.toHaveBeenCalled();
    });
});

describe("PATCH /v1/businesses/current", () => {
    const body = { business_name: "Kopi Pagi", location: "Mataram, NTB" };

    it("updates the authenticated owner business", async () => {
        const updated = { id: businessId, businessName: body.business_name, location: body.location };
        const first = jest.fn().mockResolvedValue({ id: businessId });
        const update = jest.fn().mockResolvedValue(updated);
        jest.spyOn(businessCollection, "where").mockReturnValue({ first, update });

        const response = await authorized("patch", "/v1/businesses/current").send(body);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Bisnis berhasil diperbarui.",
            data: { business_id: businessId, business_name: body.business_name, location: body.location }
        });
        expect(businessCollection.where).toHaveBeenNthCalledWith(1, { id: businessId, ownerId });
        expect(update).toHaveBeenCalledWith({ businessName: body.business_name, location: body.location });
    });

    it("returns 403 when a non-owner tries to update the business", async () => {
        const response = await authorized("patch", "/v1/businesses/current", "KARYAWAN").send(body);

        expect(response.status).toBe(403);
        expect(response.body.code).toBe("FORBIDDEN_ACCESS");
    });

    it("validates business update fields", async () => {
        const response = await authorized("patch", "/v1/businesses/current").send({ ...body, location: "" });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe("VALIDATION_ERROR");
    });

    it("rejects an empty business name without changing the stored business (API-105)", async () => {
        const first = jest.fn().mockResolvedValue({ id: businessId });
        const update = jest.fn();
        jest.spyOn(businessCollection, "where").mockReturnValue({ first, update });

        const response = await authorized("patch", "/v1/businesses/current")
            .send({ business_name: "", location: "Mataram" });

        expect(response.status).toBe(422);
        expect(response.body).toMatchObject({ status: "error", code: "VALIDATION_ERROR" });
        expect(update).not.toHaveBeenCalled();
    });
});

describe("PATCH /v1/profile/password", () => {
    const body = { current_password: "old-password", new_password: "new-password-123" };

    it("updates the password after verifying the current password", async () => {
        const oldHash = await bcrypt.hash(body.current_password, 4);
        const first = jest.fn().mockResolvedValue({ id: ownerId, password: oldHash });
        const update = jest.fn().mockResolvedValue(undefined);
        jest.spyOn(ownerCollection, "where").mockReturnValue({ first, update });

        const response = await authorized("patch", "/v1/profile/password").send(body);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ status: "success", message: "Password berhasil diubah." });
        expect(ownerCollection.where).toHaveBeenNthCalledWith(1, { id: ownerId });
        expect(update).toHaveBeenCalledTimes(1);
        expect(await bcrypt.compare(body.new_password, update.mock.calls[0][0].password)).toBe(true);
        expect(update.mock.calls[0][0].password).not.toBe(body.new_password);
    });

    it("returns WRONG_CURRENT_PASSWORD when the current password is incorrect", async () => {
        const oldHash = await bcrypt.hash("different-password", 4);
        const first = jest.fn().mockResolvedValue({ id: ownerId, password: oldHash });
        const update = jest.fn();
        jest.spyOn(ownerCollection, "where").mockReturnValue({ first, update });

        const response = await authorized("patch", "/v1/profile/password").send(body);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            status: "error",
            code: "WRONG_CURRENT_PASSWORD",
            message: "Password saat ini yang Anda masukkan tidak sesuai."
        });
        expect(update).not.toHaveBeenCalled();
    });

    it("validates the new password length", async () => {
        const response = await authorized("patch", "/v1/profile/password").send({
            ...body,
            new_password: "short"
        });

        expect(response.status).toBe(422);
        expect(response.body).toEqual({
            status: "error",
            code: "VALIDATION_ERROR",
            message: "Password baru minimal terdiri dari 8 karakter.",
            errors: { new_password: ["\"new_password\" length must be at least 8 characters long"] }
        });
    });

    it("updates a karyawan password using the employee record", async () => {
        const oldHash = await bcrypt.hash(body.current_password, 4);
        const first = jest.fn().mockResolvedValue({ id: ownerId, password: oldHash });
        const update = jest.fn().mockResolvedValue(undefined);
        jest.spyOn(employeeCollection, "where").mockReturnValue({ first, update });

        const response = await authorized("patch", "/v1/profile/password", "KARYAWAN").send(body);

        expect(response.status).toBe(200);
        expect(employeeCollection.where).toHaveBeenCalledWith({ id: ownerId, businessId });
        expect(await bcrypt.compare(body.new_password, update.mock.calls[0][0].password)).toBe(true);
    });
});
