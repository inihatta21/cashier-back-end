import supportService from "../service/support-service.js";

const createSupportTicketController = async (req, res, next) => {
    try {
        const result = await supportService.createSupportTicket(req.body, req.user);
        return res.status(201).json({
            status: "success",
            message: "Pesan bantuan berhasil dikirim.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

export { createSupportTicketController };
