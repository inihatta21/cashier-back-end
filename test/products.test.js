import request from "supertest";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";

const businessCollection = db.orm.public.Business;
const productCollection = db.orm.public.Product;
const originalJwtSecret = process.env.JWT_SECRET;

const createAccessToken = (businessId = "biz_98765") =>
    jwt.sign(
        { role: "OWNER", user_id: "usr_owner_001", businesses_id: businessId },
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

describe("GET /v1/businesses/:business_id/products", () => {
    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .get("/v1/businesses/biz_98765/products")
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 400 when stock_status query param is invalid", async () => {
        const token = createAccessToken("biz_98765");
        const response = await request(web)
            .get("/v1/businesses/biz_98765/products?stock_status=INVALID")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            status: "error",
            code: "INVALID_QUERY_PARAM",
            message: "Parameter pencarian atau filter stok tidak valid.",
            errors: {
                stock_status: [
                    "Nilai harus salah satu dari: ALL, AVAILABLE, LOW_STOCK, OUT_OF_STOCK."
                ]
            }
        });
    });

    it("returns 403 when business_id does not match token businesses_id", async () => {
        const token = createAccessToken("biz_other");
        const response = await request(web)
            .get("/v1/businesses/biz_98765/products")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            status: "error",
            code: "BUSINESS_ACCESS_DENIED",
            message: "Anda tidak memiliki akses ke produk pada bisnis ini."
        });
    });

    it("returns 404 when business is not found", async () => {
        const token = createAccessToken("biz_98765");
        jest.spyOn(businessCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue(null)
        });

        const response = await request(web)
            .get("/v1/businesses/biz_98765/products")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            status: "error",
            code: "BUSINESS_NOT_FOUND",
            message: "Bisnis tidak ditemukan."
        });
    });

    it("returns 200 with filtered and paginated product list", async () => {
        const token = createAccessToken("biz_98765");
        jest.spyOn(businessCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "biz_98765" })
        });
        jest.spyOn(productCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([
                {
                    id: "prd_01",
                    businessId: "biz_98765",
                    productCode: "123456",
                    name: "Paracetamol 500mg",
                    stock: 20,
                    price: 10000,
                    customAttributes: {
                        expired_date: "2027-08-15",
                        rack_location: "A-02"
                    }
                },
                {
                    id: "prd_02",
                    businessId: "biz_98765",
                    productCode: "789012",
                    name: "Vitamin C",
                    stock: 0,
                    price: 15000,
                    customAttributes: {}
                }
            ])
        });

        const response = await request(web)
            .get("/v1/businesses/biz_98765/products?search=paracetamol&page=1&limit=20")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Daftar produk berhasil diambil.",
            data: [
                {
                    id: "prd_01",
                    business_id: "biz_98765",
                    product_code: "123456",
                    name: "Paracetamol 500mg",
                    stock: 20,
                    price: 10000,
                    custom_attributes: {
                        expired_date: "2027-08-15",
                        rack_location: "A-02"
                    }
                }
            ],
            meta: {
                current_page: 1,
                total_pages: 1,
                total_items: 1
            }
        });
    });
});

describe("POST /v1/businesses/:business_id/products", () => {
    const validProduct = {
        product_code: "445566",
        name: "Amoxicillin 500mg",
        stock: 35,
        price: 18000,
        custom_attributes: {
            expired_date: "2027-11-30",
            rack_location: "B-04"
        }
    };

    const createRoleToken = (role = "OWNER", businessId = "biz_98765") =>
        jwt.sign(
            { role, user_id: "usr_owner_001", businesses_id: businessId },
            process.env.JWT_SECRET,
            { expiresIn: "15m" }
        );

    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .post("/v1/businesses/biz_98765/products")
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validProduct);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 403 when user is not OWNER", async () => {
        const token = createRoleToken("KARYAWAN", "biz_98765");
        const response = await request(web)
            .post("/v1/businesses/biz_98765/products")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validProduct);

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            status: "error",
            code: "FORBIDDEN_ACCESS",
            message: "Anda tidak memiliki izin untuk menambah produk pada bisnis ini."
        });
    });

    it("returns 422 when product payload is invalid", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        const response = await request(web)
            .post("/v1/businesses/biz_98765/products")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send({
                product_code: "445566",
                name: "",
                stock: 1.5,
                price: -1000
            });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe("VALIDATION_ERROR");
        expect(response.body.message).toBe("Periksa kembali data produk yang Anda masukkan.");
    });

    it("returns 409 when product_code already exists in the business", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        jest.spyOn(productCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "prd_01" })
        });
        const create = jest.spyOn(productCollection, "create");

        const response = await request(web)
            .post("/v1/businesses/biz_98765/products")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validProduct);

        expect(response.status).toBe(409);
        expect(response.body).toEqual({
            status: "error",
            code: "DUPLICATE_PRODUCT_CODE",
            message: "ID/Kode produk sudah digunakan pada bisnis ini."
        });
        expect(create).not.toHaveBeenCalled();
    });

    it("returns 201 and creates a new product", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        jest.spyOn(productCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue(null)
        });
        const create = jest.spyOn(productCollection, "create").mockResolvedValue({
            id: "prd_02",
            businessId: "biz_98765",
            productCode: validProduct.product_code,
            name: validProduct.name,
            stock: validProduct.stock,
            price: validProduct.price,
            customAttributes: validProduct.custom_attributes
        });

        const response = await request(web)
            .post("/v1/businesses/biz_98765/products")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validProduct);

        expect(response.status).toBe(201);
        expect(response.body).toEqual({
            status: "success",
            message: "Produk berhasil ditambahkan.",
            data: {
                id: "prd_02",
                business_id: "biz_98765",
                ...validProduct
            }
        });
        expect(create).toHaveBeenCalledTimes(1);
    });
});

describe("PUT /v1/businesses/:business_id/products/:product_id", () => {
    const validProduct = {
        product_code: "445566",
        name: "Amoxicillin 500mg",
        stock: 35,
        price: 18000,
        custom_attributes: {
            expired_date: "2027-11-30",
            rack_location: "B-04"
        }
    };

    const createRoleToken = (role = "OWNER", businessId = "biz_98765") =>
        jwt.sign(
            { role, user_id: "usr_owner_001", businesses_id: businessId },
            process.env.JWT_SECRET,
            { expiresIn: "15m" }
        );

    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/prd_02")
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validProduct);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 403 when user is not OWNER", async () => {
        const token = createRoleToken("KARYAWAN", "biz_98765");
        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/prd_02")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validProduct);

        expect(response.status).toBe(403);
        expect(response.body.code).toBe("FORBIDDEN_ACCESS");
    });

    it("returns 404 when product is not found", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        jest.spyOn(productCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue(null)
        });

        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/prd_99")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validProduct);

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            status: "error",
            code: "PRODUCT_NOT_FOUND",
            message: "Produk tidak ditemukan pada bisnis ini."
        });
    });

    it("returns 422 when update payload is invalid", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/prd_02")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send({ ...validProduct, price: -1 });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe("VALIDATION_ERROR");
        expect(response.body.message).toBe("Data perubahan produk tidak valid.");
    });

    it("returns 409 when product_code is already used by another product", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        const first = jest
            .fn()
            .mockResolvedValueOnce({ id: "prd_02", businessId: "biz_98765" })
            .mockResolvedValueOnce({ id: "prd_other", productCode: "445566" });
        jest.spyOn(productCollection, "where").mockReturnValue({ first });

        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/prd_02")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validProduct);

        expect(response.status).toBe(409);
        expect(response.body).toEqual({
            status: "error",
            code: "DUPLICATE_PRODUCT_CODE",
            message: "ID/Kode produk sudah dipakai produk lain."
        });
    });

    it("returns 200 and updates the product", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        const first = jest
            .fn()
            .mockResolvedValueOnce({ id: "prd_02", businessId: "biz_98765" })
            .mockResolvedValueOnce({ id: "prd_02", productCode: "445566" });
        const update = jest.fn().mockResolvedValue({
            id: "prd_02",
            businessId: "biz_98765",
            productCode: validProduct.product_code,
            name: validProduct.name,
            stock: validProduct.stock,
            price: validProduct.price,
            customAttributes: validProduct.custom_attributes
        });
        jest.spyOn(productCollection, "where").mockReturnValue({ first, update });

        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/prd_02")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validProduct);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Produk berhasil diperbarui.",
            data: {
                id: "prd_02",
                business_id: "biz_98765",
                ...validProduct
            }
        });
        expect(update).toHaveBeenCalledTimes(1);
    });
});

describe("DELETE /v1/businesses/:business_id/products/:product_id", () => {
    const transactionItemCollection = db.orm.public.TransactionItem;

    const createRoleToken = (role = "OWNER", businessId = "biz_98765") =>
        jwt.sign(
            { role, user_id: "usr_owner_001", businesses_id: businessId },
            process.env.JWT_SECRET,
            { expiresIn: "15m" }
        );

    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .delete("/v1/businesses/biz_98765/products/prd_02")
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 403 when user is not OWNER", async () => {
        const token = createRoleToken("KARYAWAN", "biz_98765");
        const response = await request(web)
            .delete("/v1/businesses/biz_98765/products/prd_02")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(403);
        expect(response.body.code).toBe("FORBIDDEN_ACCESS");
    });

    it("returns 404 when product is not found", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        jest.spyOn(productCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue(null)
        });

        const response = await request(web)
            .delete("/v1/businesses/biz_98765/products/prd_99")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            status: "error",
            code: "PRODUCT_NOT_FOUND",
            message: "Produk tidak ditemukan atau sudah dihapus."
        });
    });

    it("returns 409 when product is already used in a transaction", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        jest.spyOn(productCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "prd_02", businessId: "biz_98765" })
        });
        jest.spyOn(transactionItemCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "item_01", productId: "prd_02" })
        });

        const response = await request(web)
            .delete("/v1/businesses/biz_98765/products/prd_02")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(409);
        expect(response.body).toEqual({
            status: "error",
            code: "PRODUCT_IN_USE",
            message: "Produk tidak dapat dihapus karena sudah memiliki riwayat transaksi. Nonaktifkan atau ubah stok menjadi 0."
        });
    });

    it("returns 200 and deletes the product", async () => {
        const token = createRoleToken("OWNER", "biz_98765");
        const del = jest.fn().mockResolvedValue(undefined);
        jest.spyOn(productCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "prd_02", businessId: "biz_98765" }),
            delete: del
        });
        jest.spyOn(transactionItemCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue(null)
        });

        const response = await request(web)
            .delete("/v1/businesses/biz_98765/products/prd_02")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Produk berhasil dihapus."
        });
        expect(del).toHaveBeenCalledTimes(1);
    });
});
