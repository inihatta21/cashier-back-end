import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import { createSupportTicketSchema } from "../validation/support-validation.js";

const mailSender = {
    send: async () => {
        // Implementasi pengirim email dapat di-override / di-mock pada pengujian
    }
};

const createSupportTicket = async (body, user) => {
    const payload = validate(
        createSupportTicketSchema,
        body,
        "Subjek dan isi pesan bantuan tidak boleh kosong."
    );

    const ticket = await db.orm.public.SupportTicket.create({
        ownerId: user?.role === "OWNER" ? user.user_id : null,
        employeeId: user?.role === "KARYAWAN" ? user.user_id : null,
        businessId: user?.businesses_id ?? null,
        subject: payload.subject,
        message: payload.message
    });

    try {
        await mailSender.send({
            ticketId: ticket.id,
            subject: payload.subject,
            message: payload.message
        });
    } catch {
        throw new ResponseError(
            500,
            "Terjadi gangguan saat mengirim pesan. Silakan coba beberapa saat lagi.",
            "MAIL_DELIVERY_FAILED"
        );
    }

    return {
        ticket_id: ticket.id
    };
};

export { mailSender };
export default { createSupportTicket, mailSender };
