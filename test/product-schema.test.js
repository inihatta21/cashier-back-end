import request from "supertest";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";

const businessCollection = db.orm.public.Business;
const customFieldCollection = db.orm.public.ProductCustomField;
const originalJwtSecret = process.env.JWT_SECRET;

const createAccessToken = (role = "OWNER", businessId = "biz_98765") =>
    jwt.sign(
        { role, user_id: "usr_owner_001", businesses_id: businessId },
        process.env.JWT_SECRET,
        { expiresIn: "15m" }
    );

const validCustomFieldsPayload = {
    custom_fields: [
        {
            key: "expired_date",
            label: "Tanggal Kadaluarsa",
            type: "date",
            required: false
        },
        {
            key: "rack_location",
            label: "Kode Rak",
            type: "string",
            required: false
        }
    ]
};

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

describe("GET /v1/businesses/:business_id/products/schema", () => {
    it("returns 401 UNAUTHENTICATED when access token is expired (API-118)", async () => {
        const expiredToken = jwt.sign(
            { role: "OWNER", user_id: "usr_owner_001", businesses_id: "biz_98765" },
            process.env.JWT_SECRET,
            { expiresIn: -10 }
        );
        const response = await request(web)
            .get("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${expiredToken}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHENTICATED",
            message: "Sesi login Anda telah berakhir. Silakan login kembali."
        });
    });

    it("returns 401 UNAUTHENTICATED when refresh_token cookie is missing (API-119)", async () => {
        const token = createAccessToken("OWNER", "biz_98765");
        const response = await request(web)
            .get("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHENTICATED",
            message: "Sesi login Anda telah berakhir. Silakan login kembali."
        });
    });

    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .get("/v1/businesses/biz_98765/products/schema")
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 403 when business_id does not match token businesses_id", async () => {
        const token = createAccessToken("OWNER", "biz_other");
        const response = await request(web)
            .get("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            status: "error",
            code: "BUSINESS_ACCESS_DENIED",
            message: "Anda tidak memiliki akses ke bisnis ini."
        });
    });

    it("returns 404 when business is not found", async () => {
        const token = createAccessToken("OWNER", "biz_98765");
        jest.spyOn(businessCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue(null)
        });

        const response = await request(web)
            .get("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            status: "error",
            code: "BUSINESS_NOT_FOUND",
            message: "Data bisnis tidak ditemukan."
        });
    });

    it("returns 200 with empty custom_fields when none exist", async () => {
        const token = createAccessToken("OWNER", "biz_98765");
        jest.spyOn(businessCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({
                id: "biz_98765",
                category: "FARMASI"
            })
        });
        jest.spyOn(customFieldCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([])
        });

        const response = await request(web)
            .get("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.body.data.category).toBe("FARMASI");
        expect(response.body.data.custom_fields).toEqual([]);
        expect(response.body.data.core_fields).toHaveLength(4);
    });

    it("returns 200 with core_fields and custom_fields when found", async () => {
        const token = createAccessToken("OWNER", "biz_98765");
        jest.spyOn(businessCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({
                id: "biz_98765",
                category: "FARMASI"
            })
        });
        jest.spyOn(customFieldCollection, "where").mockReturnValue({
            all: jest.fn().mockResolvedValue([
                {
                    fieldKey: "expired_date",
                    label: "Tanggal Kadaluarsa",
                    fieldType: "DATE",
                    isRequired: false
                },
                {
                    fieldKey: "dosage_unit",
                    label: "Satuan / Dosis",
                    fieldType: "STRING",
                    isRequired: false
                }
            ])
        });

        const response = await request(web)
            .get("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"]);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Skema kolom produk berhasil diambil.",
            data: {
                category: "FARMASI",
                core_fields: [
                    { key: "product_code", label: "ID Produk", type: "string", required: true },
                    { key: "name", label: "Nama Produk", type: "string", required: true },
                    { key: "stock", label: "Stok", type: "integer", required: true },
                    { key: "price", label: "Harga", type: "number", required: true }
                ],
                custom_fields: [
                    { key: "expired_date", label: "Tanggal Kadaluarsa", type: "date", required: false },
                    { key: "dosage_unit", label: "Satuan / Dosis", type: "string", required: false }
                ]
            }
        });
    });
});

describe("POST /v1/businesses/:business_id/products/schema", () => {
    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .post("/v1/businesses/biz_98765/products/schema")
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validCustomFieldsPayload);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 403 when user is not OWNER", async () => {
        const token = createAccessToken("KARYAWAN", "biz_98765");
        const response = await request(web)
            .post("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validCustomFieldsPayload);

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            status: "error",
            code: "FORBIDDEN_ACCESS",
            message: "Anda tidak memiliki izin untuk mengakses endpoint ini."
        });
    });

    it("returns 422 when custom field definition is invalid", async () => {
        const token = createAccessToken("OWNER", "biz_98765");
        const response = await request(web)
            .post("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send({
                custom_fields: [
                    {
                        key: "invalid-key!",
                        label: "Invalid",
                        type: "unknown",
                        required: false
                    }
                ]
            });

        expect(response.status).toBe(422);
        expect(response.body).toEqual({
            status: "error",
            code: "VALIDATION_ERROR",
            message: "Definisi kolom kustom tidak valid.",
            errors: {
                "custom_fields.0.key": [
                    "Key kolom wajib diisi dan hanya boleh berisi huruf, angka, atau underscore."
                ],
                "custom_fields.0.type": [
                    "Tipe data harus berupa string, number, integer, boolean, atau date."
                ]
            }
        });
    });

    it("returns 200 and creates custom fields", async () => {
        const token = createAccessToken("OWNER", "biz_98765");
        const create = jest.spyOn(customFieldCollection, "create").mockImplementation(async (data) => ({
            id: `cf_${data.fieldKey}`,
            ...data
        }));

        const response = await request(web)
            .post("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validCustomFieldsPayload);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Struktur kolom produk berhasil diperbarui.",
            data: validCustomFieldsPayload
        });
        expect(create).toHaveBeenCalledTimes(2);
    });
});

describe("PUT /v1/businesses/:business_id/products/schema", () => {
    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/schema")
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validCustomFieldsPayload);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 403 when user is not OWNER", async () => {
        const token = createAccessToken("KARYAWAN", "biz_98765");
        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validCustomFieldsPayload);

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            status: "error",
            code: "FORBIDDEN_ACCESS",
            message: "Anda tidak memiliki izin untuk mengakses endpoint ini."
        });
    });

    it("returns 422 when custom field definition is invalid", async () => {
        const token = createAccessToken("OWNER", "biz_98765");
        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send({
                custom_fields: [
                    {
                        key: "bad key!",
                        label: "Invalid",
                        type: "invalid",
                        required: false
                    }
                ]
            });

        expect(response.status).toBe(422);
        expect(response.body.code).toBe("VALIDATION_ERROR");
    });

    it("returns 200 and replaces existing custom fields", async () => {
        const token = createAccessToken("OWNER", "biz_98765");
        const del = jest.fn().mockResolvedValue(undefined);
        jest.spyOn(customFieldCollection, "where").mockReturnValue({ delete: del });
        const create = jest.spyOn(customFieldCollection, "create").mockImplementation(async (data) => ({
            id: `cf_${data.fieldKey}`,
            ...data
        }));

        const response = await request(web)
            .put("/v1/businesses/biz_98765/products/schema")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validCustomFieldsPayload);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: "success",
            message: "Struktur kolom produk berhasil diperbarui.",
            data: validCustomFieldsPayload
        });
        expect(del).toHaveBeenCalledTimes(1);
        expect(create).toHaveBeenCalledTimes(2);
    });
});
