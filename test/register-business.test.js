import request from "supertest";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";

const businessCollection = db.orm.public.Business;
const validRequest = {
    business_name: "Kopi Senja",
    location: "Mataram, NTB",
    category: "MAKANAN_CAFFE"
};

const originalJwtSecret = process.env.JWT_SECRET;

const createAccessToken = () =>
    jwt.sign({ role: "OWNER", user_id: "usr_owner_001" }, process.env.JWT_SECRET, {
        expiresIn: "15m"
    });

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

describe("POST /v1/businesses/register", () => {
    it("returns 401 when Authorization header is missing", async () => {
        const response = await request(web)
            .post("/v1/businesses/register")
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validRequest);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 401 when refresh_token cookie is missing", async () => {
        const token = createAccessToken();
        const response = await request(web)
            .post("/v1/businesses/register")
            .set("Authorization", `Bearer ${token}`)
            .send(validRequest);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHENTICATED");
    });

    it("returns 422 when request payload is invalid", async () => {
        const token = createAccessToken();
        const response = await request(web)
            .post("/v1/businesses/register")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send({
                ...validRequest,
                business_name: "",
                category: "INVALID_CATEGORY"
            });

        expect(response.status).toBe(422);
        expect(response.body).toEqual({
            status: "error",
            code: "VALIDATION_ERROR",
            message: "Lengkapi detail bisnis dan pilih jenis usaha.",
            errors: {
                business_name: ["Nama bisnis wajib diisi."],
                category: ["Pilihan jenis usaha tidak valid."]
            }
        });
    });

    it("returns 409 when the owner already has a registered business", async () => {
        const token = createAccessToken();
        jest.spyOn(businessCollection, "where").mockReturnValue({
            first: jest.fn().mockResolvedValue({ id: "biz_98765" })
        });
        const create = jest.spyOn(businessCollection, "create");

        const response = await request(web)
            .post("/v1/businesses/register")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validRequest);

        expect(response.status).toBe(409);
        expect(response.body).toEqual({
            status: "error",
            code: "BUSINESS_ALREADY_EXISTS",
            message: "Akun ini sudah memiliki profil bisnis terdaftar."
        });
        expect(create).not.toHaveBeenCalled();
    });

    it("creates a new business and returns 201", async () => {
        const token = createAccessToken();
        const createdBusiness = {
            id: "biz_98765",
            ownerId: validRequest.owner_id,
            businessName: validRequest.business_name,
            location: validRequest.location,
            category: validRequest.category
        };
        const first = jest.fn().mockResolvedValue(null);
        const create = jest.fn().mockResolvedValue(createdBusiness);
        jest.spyOn(businessCollection, "where").mockReturnValue({ first });
        jest.spyOn(businessCollection, "create").mockImplementation(create);

        const response = await request(web)
            .post("/v1/businesses/register")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send(validRequest);

        expect(response.status).toBe(201);
        expect(response.body).toEqual({
            status: "success",
            message: "Bisnis berhasil didaftarkan.",
            data: {
                business_id: "biz_98765",
                business_name: "Kopi Senja",
                location: "Mataram, NTB",
                category: "MAKANAN_CAFFE"
            }
        });
        expect(create).toHaveBeenCalledWith({
            ownerId: "usr_owner_001",
            businessName: validRequest.business_name,
            location: validRequest.location,
            category: validRequest.category
        });
    });
});
