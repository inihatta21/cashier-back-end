import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";

const ownerCollection = db.orm.public.UserOwner;
const businessCollection = db.orm.public.Business;

const validLogin = {
    email: "marco026@gmail.com",
    password: "password-123",
    role: "OWNER"
};

const originalJwtSecret = process.env.JWT_SECRET;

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

describe("POST /v1/auth/login", () => {
    it("returns 422 when login payload is invalid", async () => {
        const response = await request(web)
            .post("/v1/auth/login")
            .send({ email: "invalid", password: "", role: "ADMIN" });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe("VALIDATION_ERROR");
    });

    it("returns 401 when email is not registered", async () => {
        jest.spyOn(ownerCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue(null)
        });

        const response = await request(web)
            .post("/v1/auth/login")
            .send(validLogin);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "INVALID_CREDENTIALS",
            message: "Email atau password yang Anda masukkan salah."
        });
    });

    it("returns 401 when password is incorrect", async () => {
        const hashedPassword = await bcrypt.hash("correct-password", 10);
        jest.spyOn(ownerCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({
                id: "usr_owner_001",
                email: validLogin.email,
                password: hashedPassword
            })
        });

        const response = await request(web)
            .post("/v1/auth/login")
            .send(validLogin);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "INVALID_CREDENTIALS",
            message: "Email atau password yang Anda masukkan salah."
        });
    });

    it("returns 200 with access_token, business data, and auth cookies for owner", async () => {
        const hashedPassword = await bcrypt.hash(validLogin.password, 10);
        jest.spyOn(ownerCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({
                id: "usr_owner_001",
                employeeCode: "10456976",
                fullName: "Marco",
                email: validLogin.email,
                password: hashedPassword,
                avatarUrl: "https://cdn.cashier-app.com/avatars/marco.jpg"
            })
        });
        jest.spyOn(businessCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({
                id: "biz_98765",
                businessName: "Kopi Senja",
                category: "MAKANAN_CAFFE"
            })
        });

        const response = await request(web)
            .post("/v1/auth/login")
            .send(validLogin);

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            status: "success",
            message: "Login berhasil.",
            data: {
                user: {
                    id: "usr_owner_001",
                    employee_code: "10456976",
                    full_name: "Marco",
                    avatar_url: "https://cdn.cashier-app.com/avatars/marco.jpg",
                    business: {
                        id: "biz_98765",
                        name: "Kopi Senja",
                        category: "MAKANAN_CAFFE"
                    }
                }
            }
        });
        expect(jwt.verify(response.body.data.access_token, "test-secret")).toMatchObject({
            role: "OWNER",
            user_id: "usr_owner_001",
            businesses_id: "biz_98765"
        });

        const cookies = response.headers["set-cookie"] || [];
        const refreshCookie = cookies.find((c) => c.startsWith("refresh_token=") && c.includes("HttpOnly"));
        expect(refreshCookie).toBeDefined();
        const refreshToken = refreshCookie.split(";")[0].replace("refresh_token=", "");
        expect(jwt.verify(refreshToken, "test-secret")).toMatchObject({
            role: "OWNER",
            user_id: "usr_owner_001",
            businesses_id: "biz_98765"
        });
    });

    it("returns a session with no business when owner has not registered one", async () => {
        const hashedPassword = await bcrypt.hash(validLogin.password, 10);
        jest.spyOn(ownerCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({
                id: "usr_owner_001",
                employeeCode: "10456976",
                fullName: "Marco",
                email: validLogin.email,
                password: hashedPassword,
                avatarUrl: null
            })
        });
        jest.spyOn(businessCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue(null)
        });

        const response = await request(web)
            .post("/v1/auth/login")
            .send(validLogin);

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            status: "success",
            data: { user: { business: {} } }
        });
        expect(jwt.verify(response.body.data.access_token, "test-secret")).toMatchObject({
            role: "OWNER",
            user_id: "usr_owner_001",
            businesses_id: null
        });
        const refreshCookie = (response.headers["set-cookie"] || [])
            .find((cookie) => cookie.startsWith("refresh_token=") && cookie.includes("HttpOnly"));
        expect(refreshCookie).toBeDefined();
    });

    it("returns 200 with tokens and cookies when karyawan logs in", async () => {
        const employeeCollection = db.orm.public.UserEmployee;
        const hashedPassword = await bcrypt.hash("karyawan-123", 10);
        jest.spyOn(employeeCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({
                id: "usr_karyawan_001",
                businessId: "biz_98765",
                idEmployees: "EMP001",
                fullName: "Alexis",
                phoneNumber: "081234567899",
                password: hashedPassword,
                avatarUrl: null
            })
        });
        jest.spyOn(businessCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({
                id: "biz_98765",
                businessName: "Kopi Senja",
                category: "MAKANAN_CAFFE"
            })
        });

        const response = await request(web)
            .post("/v1/auth/login")
            .send({
                email: "EMP001",
                password: "karyawan-123",
                role: "KARYAWAN"
            });

        expect(response.status).toBe(200);
        expect(jwt.verify(response.body.data.access_token, "test-secret")).toMatchObject({
            role: "KARYAWAN",
            user_id: "usr_karyawan_001",
            businesses_id: "biz_98765"
        });

        const cookies = response.headers["set-cookie"] || [];
        const refreshCookie = cookies.find((c) => c.startsWith("refresh_token=") && c.includes("HttpOnly"));
        expect(refreshCookie).toBeDefined();
        const refreshToken = refreshCookie.split(";")[0].replace("refresh_token=", "");
        expect(jwt.verify(refreshToken, "test-secret")).toMatchObject({
            role: "KARYAWAN",
            user_id: "usr_karyawan_001",
            businesses_id: "biz_98765"
        });
    });
});
