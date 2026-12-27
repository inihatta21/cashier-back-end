import request from "supertest";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";

const productCollection = db.orm.public.Product;
const transactionCollection = db.orm.public.Transaction;
const transactionItemCollection = db.orm.public.TransactionItem;
const employeeCollection = db.orm.public.UserEmployee;
const ownerCollection = db.orm.public.UserOwner;
const originalJwtSecret = process.env.JWT_SECRET;

const createAccessToken = () => jwt.sign(
    { role: "OWNER", user_id: "usr_owner_001", businesses_id: "biz_98765" },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
);

const payload = { items: [{ product_id: "prd_01", quantity: 2 }], payment_method: "CASH" };

beforeEach(() => {
    process.env.JWT_SECRET = "test-secret";
});

afterEach(() => {
    jest.restoreAllMocks();
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
});

const postTransaction = (body = payload) => request(web)
    .post("/v1/transactions")
    .set("Authorization", `Bearer ${createAccessToken()}`)
    .set("Cookie", ["refresh_token=signed-token"])
    .send(body);

describe("POST /v1/transactions", () => {
    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .post("/v1/transactions")
            .set("Cookie", ["refresh_token=signed-token"])
            .send(payload);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("rejects an invalid request body", async () => {
        const response = await postTransaction({ items: [{ product_id: "prd_01", quantity: 0 }], payment_method: "CASH" });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe("VALIDATION_ERROR");
    });

    it("returns EMPTY_CART for an empty cart", async () => {
        const response = await postTransaction({ items: [], payment_method: "CASH" });

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            status: "error",
            code: "EMPTY_CART",
            message: "Pilih minimal satu produk sebelum menyelesaikan transaksi."
        });
    });

    it("returns PRODUCT_NOT_FOUND when a product is unavailable", async () => {
        jest.spyOn(productCollection, "where").mockReturnValue({ first: jest.fn().mockResolvedValue(null) });

        const response = await postTransaction();

        expect(response.status).toBe(404);
        expect(response.body.code).toBe("PRODUCT_NOT_FOUND");
    });

    it("returns INSUFFICIENT_STOCK with a product-specific error", async () => {
        jest.spyOn(productCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "prd_01", name: "Air Mineral", price: 10000, stock: 1, isActive: true })
        });

        const response = await postTransaction();

        expect(response.status).toBe(422);
        expect(response.body).toEqual({
            status: "error",
            code: "INSUFFICIENT_STOCK",
            message: "Stok produk tidak mencukupi untuk jumlah yang diminta.",
            errors: { prd_01: ["Sisa stok Air Mineral hanya 1 unit."] }
        });
    });

    it("creates transaction and items, decrements stock, and returns documented data", async () => {
        const product = { id: "prd_01", name: "Air Mineral", price: 10000, stock: 5, isActive: true };
        const stockUpdate = jest.fn().mockResolvedValue({ ...product, stock: 3 });
        jest.spyOn(productCollection, "where").mockReturnValue({ first: jest.fn().mockResolvedValue(product), update: stockUpdate });
        const transaction = {
            id: "trx_001",
            transactionCode: "a1b2c3d4",
            totalAmount: 20000,
            createdAt: new Date("2025-12-23T12:00:00.000Z")
        };
        const createTransaction = jest.spyOn(transactionCollection, "create").mockResolvedValue(transaction);
        const createItem = jest.spyOn(transactionItemCollection, "create").mockResolvedValue({ id: "item_01" });

        const response = await postTransaction();

        expect(response.status).toBe(201);
        expect(response.body).toEqual({
            status: "success",
            message: "Transaksi berhasil dicatat.",
            data: {
                transaction_id: "trx_001",
                transaction_code: "a1b2c3d4",
                total_amount: 20000,
                created_at: "2025-12-23T12:00:00.000Z"
            }
        });
        expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({
            businessId: "biz_98765",
            transactionCode: expect.stringMatching(/^[a-f0-9]{8}$/),
            paymentMethod: "CASH",
            totalAmount: 20000
        }));
        expect(createItem).toHaveBeenCalledWith(expect.objectContaining({
            transactionId: "trx_001",
            productId: "prd_01",
            quantity: 2,
            subtotal: 20000
        }));
        expect(stockUpdate).toHaveBeenCalledWith({ stock: 3 });
    });
});

describe("GET /v1/transactions", () => {
    it("returns filtered transaction history with summary and item descriptions", async () => {
        jest.spyOn(transactionCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([
                { id: "trx_02", transactionCode: "code02", totalAmount: 12000, createdAt: new Date("2025-12-23T14:45:00.000Z") },
                { id: "trx_01", transactionCode: "code01", totalAmount: 20000, createdAt: new Date("2025-12-23T12:00:00.000Z") },
                { id: "trx_old", transactionCode: "old01", totalAmount: 5000, createdAt: new Date("2025-12-22T08:00:00.000Z") }
            ])
        });
        jest.spyOn(transactionItemCollection, "where").mockImplementation(({ transactionId }) => ({
            all: jest.fn().mockResolvedValue(transactionId === "trx_02"
                ? [{ productName: "Air Mineral", quantity: 2 }, { productName: "Snack", quantity: 1 }]
                : [
                    { productName: "Roti", quantity: 2 },
                    { productName: "Susu", quantity: 1 },
                    { productName: "Kopi", quantity: 1 }
                ])
        }));

        const response = await request(web)
            .get("/v1/transactions?date=2025-12-23&page=1&limit=1")
            .set("Authorization", `Bearer ${createAccessToken()}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Laporan dan riwayat transaksi berhasil diambil.",
            summary: { total_revenue: 32000, total_transactions: 2, net_income: 32000 },
            data: [{
                id: "trx_02",
                transaction_code: "code02",
                items_summary: "Air Mineral (2), Snack (1)",
                total_amount: 12000,
                time: "14:45",
                created_at: "2025-12-23T14:45:00.000Z"
            }]
        });
        expect(transactionItemCollection.where).toHaveBeenCalledTimes(1);
    });

    it("returns 400 for an invalid date filter", async () => {
        const response = await request(web)
            .get("/v1/transactions?date=23-12-2025")
            .set("Authorization", `Bearer ${createAccessToken()}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            status: "error",
            code: "INVALID_DATE_RANGE",
            message: "Format filter transaksi tidak valid."
        });
    });

    it("uses default pagination values when query params are omitted", async () => {
        jest.spyOn(transactionCollection, "where").mockReturnValue({ all: jest.fn().mockResolvedValue([]) });
        jest.spyOn(transactionItemCollection, "where");

        const response = await request(web)
            .get("/v1/transactions")
            .set("Authorization", `Bearer ${createAccessToken()}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.body.summary).toEqual({ total_revenue: 0, total_transactions: 0, net_income: 0 });
        expect(response.body.data).toEqual([]);
    });
});

describe("GET /v1/transactions/:transaction_id", () => {
    const authenticatedGet = (transactionId = "trx_001") => request(web)
        .get(`/v1/transactions/${transactionId}`)
        .set("Authorization", `Bearer ${createAccessToken()}`)
        .set("Cookie", ["refresh_token=signed-token"]);

    it("returns transaction details with cashier and line items", async () => {
        jest.spyOn(transactionCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({
                id: "trx_001",
                businessId: "biz_98765",
                OwnerId: "usr_owner_001",
                EmployeeId: "emp_01",
                transactionCode: "Gvy2344",
                paymentMethod: "CASH",
                totalAmount: 35000,
                createdAt: new Date("2025-12-23T12:00:00.000Z")
            })
        });
        jest.spyOn(transactionItemCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([
                { productId: "prd_01", productName: "Air Mineral", unitPrice: 10000, quantity: 2, subtotal: 20000 },
                { productId: "prd_02", productName: "Snack", unitPrice: 15000, quantity: 1, subtotal: 15000 }
            ])
        });
        jest.spyOn(employeeCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "emp_01", fullName: "Alexis" })
        });
        jest.spyOn(ownerCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "usr_owner_001", fullName: "Marco" })
        });

        const response = await authenticatedGet();

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Detail transaksi berhasil diambil.",
            data: {
                transaction_id: "trx_001",
                transaction_code: "Gvy2344",
                cashier_name: "Alexis",
                payment_method: "CASH",
                total_amount: 35000,
                created_at: "2025-12-23T12:00:00.000Z",
                items: [
                    { product_id: "prd_01", name: "Air Mineral", unit_price: 10000, quantity: 2, subtotal: 20000 },
                    { product_id: "prd_02", name: "Snack", unit_price: 15000, quantity: 1, subtotal: 15000 }
                ]
            }
        });
        expect(transactionCollection.where).toHaveBeenCalledWith({
            id: "trx_001",
            businessId: "biz_98765",
            OwnerId: "usr_owner_001"
        });
    });

    it("returns TRANSACTION_NOT_FOUND when the transaction is missing or outside the business", async () => {
        jest.spyOn(transactionCollection, "where").mockReturnValue({ first: jest.fn().mockResolvedValue(null) });

        const response = await authenticatedGet("unknown");

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            status: "error",
            code: "TRANSACTION_NOT_FOUND",
            message: "Detail transaksi tidak ditemukan."
        });
    });
});

describe("GET /v1/transactions/export", () => {
    beforeEach(() => {
        jest.spyOn(transactionCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([{
                id: "trx_001",
                transactionCode: "Gvy2344",
                totalAmount: 35000,
                createdAt: new Date("2025-12-23T12:00:00.000Z")
            }])
        });
        jest.spyOn(transactionItemCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([
                { productName: "Air Mineral", quantity: 2 },
                { productName: "Snack", quantity: 1 }
            ])
        });
    });

    it("exports a CSV attachment with the selected date in its filename", async () => {
        const response = await request(web)
            .get("/v1/transactions/export?date=2025-12-23&format=csv")
            .set("Authorization", `Bearer ${createAccessToken()}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toContain("text/csv");
        expect(response.headers["content-disposition"]).toContain("laporan-pembukuan-2025-12-23.csv");
        expect(response.text).toContain('"Gvy2344","Air Mineral (2), Snack (1)","35000","12:00"');
    });

    it("exports a PDF attachment when format is pdf", async () => {
        const response = await request(web)
            .get("/v1/transactions/export?date=2025-12-23&format=pdf")
            .set("Authorization", `Bearer ${createAccessToken()}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toContain("application/pdf");
        expect(response.headers["content-disposition"]).toContain("laporan-pembukuan-2025-12-23.pdf");
        expect(response.body.subarray(0, 8).toString()).toBe("%PDF-1.4");
    });

    it("returns UNSUPPORTED_EXPORT_FORMAT for other formats", async () => {
        const response = await request(web)
            .get("/v1/transactions/export?date=2025-12-23&format=xlsx")
            .set("Authorization", `Bearer ${createAccessToken()}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            status: "error",
            code: "UNSUPPORTED_EXPORT_FORMAT",
            message: "Format export hanya mendukung CSV atau PDF."
        });
    });

    it("returns NO_DATA_TO_EXPORT when there are no transactions on the date", async () => {
        jest.spyOn(transactionCollection, "where").mockReturnValue({ all: jest.fn().mockResolvedValue([]) });

        const response = await request(web)
            .get("/v1/transactions/export?date=2025-12-23&format=csv")
            .set("Authorization", `Bearer ${createAccessToken()}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            status: "error",
            code: "NO_DATA_TO_EXPORT",
            message: "Tidak ada data transaksi pada tanggal yang dipilih untuk diunduh."
        });
    });
});
