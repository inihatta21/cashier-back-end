import request from "supertest";
import jwt from "jsonwebtoken";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";
import { mailSender } from "../src/service/support-service.js";

const supportTicketCollection = db.orm.public.SupportTicket;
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

describe("POST /v1/support/tickets", () => {
    it("returns 401 UNAUTHENTICATED when refresh_token cookie is missing (API-151)", async () => {
        const token = createAccessToken();
        const response = await request(web)
            .post("/v1/support/tickets")
            .set("Authorization", `Bearer ${token}`)
            .send({
                subject: "Kendala Pencatatan Transaksi",
                message: "Halo tim support, saya mengalami kendala saat..."
            });

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            status: "error",
            code: "UNAUTHENTICATED",
            message: "Sesi login Anda telah berakhir. Silakan login kembali."
        });
    });

    it("returns 500 MAIL_DELIVERY_FAILED when sending support email fails (API-191)", async () => {
        const token = createAccessToken();
        jest.spyOn(supportTicketCollection, "create").mockResolvedValue({
            id: "tkt_001"
        });
        jest.spyOn(mailSender, "send").mockRejectedValue(new Error("SMTP error"));

        const response = await request(web)
            .post("/v1/support/tickets")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send({
                subject: "Kendala Pencatatan Transaksi",
                message: "Halo tim support, saya mengalami kendala saat..."
            });

        expect(response.status).toBe(500);
        expect(response.body).toEqual({
            status: "error",
            code: "MAIL_DELIVERY_FAILED",
            message: "Terjadi gangguan saat mengirim pesan. Silakan coba beberapa saat lagi."
        });
    });

    it("returns 201 when support ticket is created and email is sent", async () => {
        const token = createAccessToken();
        jest.spyOn(supportTicketCollection, "create").mockResolvedValue({
            id: "tkt_001"
        });
        jest.spyOn(mailSender, "send").mockResolvedValue(undefined);

        const response = await request(web)
            .post("/v1/support/tickets")
            .set("Authorization", `Bearer ${token}`)
            .set("Cookie", ["refresh_token=signed-token"])
            .send({
                subject: "Kendala Pencatatan Transaksi",
                message: "Halo tim support, saya mengalami kendala saat..."
            });

        expect(response.status).toBe(201);
        expect(response.body).toEqual({
            status: "success",
            message: "Pesan bantuan berhasil dikirim.",
            data: {
                ticket_id: "tkt_001"
            }
        });
    });
});
