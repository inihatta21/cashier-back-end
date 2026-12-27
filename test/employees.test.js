import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";

const employeeCollection = db.orm.public.UserEmployee;
const originalJwtSecret = process.env.JWT_SECRET;

const createAccessToken = (role = "OWNER", userId = "usr_owner_001", businessId = "biz_98765") =>
    jwt.sign(
        { role, user_id: userId, businesses_id: businessId },
        process.env.JWT_SECRET,
        { expiresIn: "15m" }
    );

beforeEach(() => {
    process.env.JWT_SECRET = "test-secret";
});

afterEach(() => {
    jest.restoreAllMocks();
    if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
    } else {
        process.env.JWT_SECRET = originalJwtSecret;
    }
});

describe("GET /v1/employees", () => {
    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .get("/v1/employees")
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 403 when user is not OWNER", async () => {
        const token = createAccessToken("KARYAWAN");
        const response = await request(web)
            .get("/v1/employees")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            status: "error",
            code: "FORBIDDEN_ACCESS",
            message: "Anda tidak memiliki izin untuk mengakses data karyawan."
        });
    });

    it("returns 200 with list of employees", async () => {
        const token = createAccessToken("OWNER");
        jest.spyOn(employeeCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([
                {
                    id: "emp_01",
                    fullName: "Alexis",
                    idEmployees: "12eer45545",
                    phoneNumber: "085784523833"
                }
            ])
        });

        const response = await request(web)
            .get("/v1/employees")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Ambil data karyawan berhasil.",
            data: [
                {
                    id: "emp_01",
                    full_name: "Alexis",
                    id_employees: "12eer45545",
                    phone_number: "085784523833"
                }
            ]
        });
    });
});

describe("POST /v1/employees", () => {
    const payload = {
        full_name: "Alexis",
        id_employees: "12eer45545",
        phone_number: "085784523833",
        password: "password-123"
    };

    it("validates the request body", async () => {
        const token = createAccessToken();
        const response = await request(web)
            .post("/v1/employees")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send({ ...payload, phone_number: "bad" });

        expect(response.status).toBe(422);
        expect(response.body).toEqual({
            status: "error",
            code: "VALIDATION_ERROR",
            message: "Mohon lengkapi semua data karyawan dengan benar.",
            errors: { phone_number: ["Nomor handphone tidak valid."] }
        });
    });

    it("returns 403 when a non-owner tries to create an employee", async () => {
        const token = createAccessToken("KARYAWAN");
        const response = await request(web)
            .post("/v1/employees")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(payload);

        expect(response.status).toBe(403);
        expect(response.body.code).toBe("FORBIDDEN_ACCESS");
    });

    it("creates an employee with a hashed password and documented response", async () => {
        const token = createAccessToken();
        const where = jest.fn().mockReturnValue({ first: jest.fn().mockResolvedValue(null) });
        const create = jest.fn().mockResolvedValue({
            id: "emp_01",
            businessId: "biz_98765",
            fullName: payload.full_name,
            idEmployees: payload.id_employees,
            phoneNumber: payload.phone_number
        });
        jest.spyOn(employeeCollection, "where").mockImplementation(where);
        jest.spyOn(employeeCollection, "create").mockImplementation(create);

        const response = await request(web)
            .post("/v1/employees")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(payload);

        expect(response.status).toBe(201);
        expect(response.body).toEqual({
            status: "success",
            message: "Karyawan berhasil ditambahkan.",
            data: {
                id: "emp_01",
                business_id: "biz_98765",
                full_name: payload.full_name,
                id_employees: payload.id_employees,
                phone_number: payload.phone_number
            }
        });
        const createInput = create.mock.calls[0][0];
        expect(createInput).toMatchObject({
            ownerId: "usr_owner_001",
            businessId: "biz_98765",
            idEmployees: payload.id_employees
        });
        expect(await bcrypt.compare(payload.password, createInput.password)).toBe(true);
        expect(response.body.data).not.toHaveProperty("password");
    });

    it("returns 409 when the employee ID is already used", async () => {
        const token = createAccessToken();
        jest.spyOn(employeeCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "emp-existing" })
        });

        const response = await request(web)
            .post("/v1/employees")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(payload);

        expect(response.status).toBe(409);
        expect(response.body).toEqual({
            status: "error",
            code: "EMAIL_ALREADY_EXISTS",
            message: "Email atau ID karyawan sudah digunakan pada akun lain."
        });
    });
});

describe("PUT /v1/employees/:employee_id", () => {
    const payload = {
        full_name: "Alexis Pratama",
        phone_number: "085784523833",
        password: "new-password"
    };
    const endpoint = "/v1/employees/emp_01";

    const authenticatedRequest = () => request(web)
        .put(endpoint)
        .set("Authorization", `Bearer ${createAccessToken()}`)
        .set("Cookie", ["refresh_token=signed-token"]);

    it("updates employee details and hashes the new password", async () => {
        const existing = {
            id: "emp_01",
            ownerId: "usr_owner_001",
            businessId: "biz_98765",
            fullName: "Alexis",
            idEmployees: "12eer45545",
            phoneNumber: "085784523833"
        };
        const update = jest.fn().mockImplementation(async (values) => ({ ...existing, ...values }));
        jest.spyOn(employeeCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue(existing),
            update
        });

        const response = await authenticatedRequest().send(payload);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            code: "UPDATE_EMPLOYEE_SUCCESS",
            message: "Update data employee success",
            data: {
                id: "emp_01",
                full_name: payload.full_name,
                id_employees: "12eer45545",
                phone_number: payload.phone_number
            }
        });
        expect(update).toHaveBeenCalledWith(expect.objectContaining({
            fullName: payload.full_name,
            phoneNumber: payload.phone_number
        }));
        expect(await bcrypt.compare(payload.password, update.mock.calls[0][0].password)).toBe(true);
    });

    it("returns 422 when update fields are invalid", async () => {
        const response = await authenticatedRequest().send({ ...payload, phone_number: "invalid" });

        expect(response.status).toBe(422);
        expect(response.body).toEqual({
            status: "error",
            code: "VALIDATION_ERROR",
            message: "Mohon lengkapi semua data karyawan dengan benar.",
            errors: { phone_number: ["Nomor handphone tidak valid."] }
        });
    });

    it("returns 404 when employee does not belong to the owner business or does not exist", async () => {
        jest.spyOn(employeeCollection, "where").mockReturnValue({ first: jest.fn().mockResolvedValue(null) });

        const response = await authenticatedRequest().send(payload);

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            status: "error",
            code: "EMPLOYEE_NOT_FOUND",
            message: "Data karyawan tidak ditemukan."
        });
    });
});

describe("DELETE /v1/employees/:employee_id", () => {
    const endpoint = "/v1/employees/emp_01";
    const authenticatedRequest = (role = "OWNER") => request(web)
        .delete(endpoint)
        .set("Authorization", `Bearer ${createAccessToken(role)}`)
        .set("Cookie", ["refresh_token=signed-token"]);

    it("deletes an employee owned by the authenticated business", async () => {
        const employee = { id: "emp_01" };
        const first = jest.fn().mockResolvedValue(employee);
        const remove = jest.fn().mockResolvedValue(undefined);
        const where = jest.fn().mockReturnValueOnce({ first }).mockReturnValueOnce({ delete: remove });
        jest.spyOn(employeeCollection, "where").mockImplementation(where);

        const response = await authenticatedRequest();

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ status: "success", message: "Data karyawan berhasil dihapus." });
        expect(where).toHaveBeenNthCalledWith(1, {
            id: "emp_01",
            ownerId: "usr_owner_001",
            businessId: "biz_98765"
        });
        expect(remove).toHaveBeenCalledTimes(1);
    });

    it("returns 403 when a non-owner tries to delete an employee", async () => {
        const response = await authenticatedRequest("KARYAWAN");

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            status: "error",
            code: "FORBIDDEN_ACCESS",
            message: "Hanya Owner yang dapat menghapus data karyawan."
        });
    });

    it("returns 404 when the employee is not found in the owner business", async () => {
        const first = jest.fn().mockResolvedValue(null);
        const remove = jest.fn();
        jest.spyOn(employeeCollection, "where").mockReturnValue({ first, delete: remove });

        const response = await authenticatedRequest();

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            status: "error",
            code: "EMPLOYEE_NOT_FOUND",
            message: "Data karyawan tidak ditemukan."
        });
        expect(remove).not.toHaveBeenCalled();
    });
});
