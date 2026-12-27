import request from "supertest";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";

const transactionCollection = db.orm.public.Transaction;
const originalJwtSecret = process.env.JWT_SECRET;

const createAccessToken = () =>
    jwt.sign(
        { role: "OWNER", user_id: "usr_owner_001", businesses_id: "biz_98765" },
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

describe("GET /v1/dashboard/summary", () => {
    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .get("/v1/dashboard/summary?date=2025-12-23")
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 401 UNAUTHENTICATED when access token is expired (API-116)", async () => {
        const expiredToken = jwt.sign(
            { role: "OWNER", user_id: "usr_owner_001", businesses_id: "biz_98765" },
            process.env.JWT_SECRET,
            { expiresIn: -10 }
        );
        const response = await request(web)
            .get("/v1/dashboard/summary?date=2025-12-23")
            .set("Authorization", `Bearer ${expiredToken}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHENTICATED",
            message: "Sesi login Anda telah berakhir. Silakan login kembali."
        });
    });

    it("returns 401 when cookie role does not match token role (API-157)", async () => {
        const token = createAccessToken();
        const response = await request(web)
            .get("/v1/dashboard/summary?date=2025-12-23")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token", "role=karyawan"]);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHENTICATED",
            message: "Sesi login Anda telah berakhir. Silakan login kembali."
        });
    });

    it("returns 401 when cookie user_id does not match token user_id (API-159)", async () => {
        const token = createAccessToken();
        const response = await request(web)
            .get("/v1/dashboard/summary?date=2025-12-23")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token", "user_id=usr_other_999"]);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHENTICATED",
            message: "Sesi login Anda telah berakhir. Silakan login kembali."
        });
    });

    it("returns 401 when user_id in token is empty (API-158)", async () => {
        const token = jwt.sign(
            { role: "OWNER", user_id: "", businesses_id: "biz_98765" },
            process.env.JWT_SECRET,
            { expiresIn: "15m" }
        );

        const response = await request(web)
            .get("/v1/dashboard/summary?date=2025-12-23")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHENTICATED",
            message: "Sesi login Anda telah berakhir. Silakan login kembali."
        });
    });

    it("returns 400 when date query format is invalid", async () => {
        const token = createAccessToken();
        const response = await request(web)
            .get("/v1/dashboard/summary?date=23-12-2025")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            status: "error",
            code: "INVALID_DATE_FORMAT",
            message: "Format tanggal harus YYYY-MM-DD."
        });
    });

    it("returns 404 when no transactions are found for the requested date", async () => {
        const token = createAccessToken();
        jest.spyOn(transactionCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([])
        });

        const response = await request(web)
            .get("/v1/dashboard/summary?date=2025-12-23")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            status: "error",
            code: "NOT_FOUND",
            message: "Data not found"
        });
    });

    it("returns 200 with total transactions and revenue for the requested date", async () => {
        const token = createAccessToken();
        jest.spyOn(transactionCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([
                { id: "trx_1", totalAmount: 500000, createdAt: "2025-12-23T08:15:00.000Z" },
                { id: "trx_2", totalAmount: 1000000, createdAt: "2025-12-23T14:30:00.000Z" },
                { id: "trx_3", totalAmount: 250000, createdAt: "2025-12-22T10:00:00.000Z" }
            ])
        });

        const response = await request(web)
            .get("/v1/dashboard/summary?date=2025-12-23")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Ringkasan dashboard berhasil diambil.",
            data: {
                date: "2025-12-23",
                sales_summary: {
                    total_transactions: 2,
                    total_revenue: 1500000
                }
            }
        });
    });
});
