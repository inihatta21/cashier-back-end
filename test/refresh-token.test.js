import request from "supertest";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";

jest.mock("../src/application/database.js", () => ({
    db: { orm: { public: { UserOwner: {
        where: ({ id }) => ({ first: async () => id === "usr_owner_001" ? { id } : null })
    } } } }
}));

const originalJwtSecret = process.env.JWT_SECRET;

beforeEach(() => {
    process.env.JWT_SECRET = "test-secret";
});

afterEach(() => {
    if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
    } else {
        process.env.JWT_SECRET = originalJwtSecret;
    }
});

describe("POST /v1/auth/refresh-token", () => {
    it("returns 401 when refresh_token cookie is missing", async () => {
        const response = await request(web).post("/v1/auth/refresh-token");

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHORIZED",
            message: "Unauthorization: refresh_token tidak valid atau sudah berakhir."
        });
    });

    it("returns 401 when refresh_token cookie is invalid", async () => {
        const response = await request(web)
            .post("/v1/auth/refresh-token")
            .set("Cookie", ["refresh_token=invalid-token"]);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHORIZED",
            message: "Unauthorization: refresh_token tidak valid atau sudah berakhir."
        });
    });

    it("returns 401 when refresh_token cookie is expired", async () => {
        const expiredToken = jwt.sign(
            { role: "OWNER", user_id: "usr_owner_001", businesses_id: "biz_98765" },
            "test-secret",
            { expiresIn: -10 }
        );

        const response = await request(web)
            .post("/v1/auth/refresh-token")
            .set("Cookie", [`refresh_token=${expiredToken}`]);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHORIZED",
            message: "Unauthorization: refresh_token tidak valid atau sudah berakhir."
        });
    });

    it("refreshes an owner session while businesses_id is null", async () => {
        const tokenWithoutBusiness = jwt.sign(
            { role: "OWNER", user_id: "usr_owner_001", businesses_id: null },
            "test-secret",
            { expiresIn: "7d" }
        );

        const response = await request(web)
            .post("/v1/auth/refresh-token")
            .set("Cookie", [`refresh_token=${tokenWithoutBusiness}`]);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe("success");
        expect(jwt.verify(response.body.data.access_token, "test-secret")).toMatchObject({
            role: "OWNER",
            user_id: "usr_owner_001",
            businesses_id: null
        });
    });

    it("returns 200 with a new access_token when refresh_token is valid", async () => {
        const refreshToken = jwt.sign(
            { role: "OWNER", user_id: "usr_owner_001", businesses_id: "biz_98765" },
            "test-secret",
            { expiresIn: "7d" }
        );

        const response = await request(web)
            .post("/v1/auth/refresh-token")
            .set("Cookie", [`refresh_token=${refreshToken}`]);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe("success");
        expect(response.body.message).toBe("Access token berhasil diperbarui.");
        expect(response.body.data.access_token).toEqual(expect.any(String));
        expect(jwt.verify(response.body.data.access_token, "test-secret")).toMatchObject({
            role: "OWNER",
            user_id: "usr_owner_001",
            businesses_id: "biz_98765"
        });
    });
});
