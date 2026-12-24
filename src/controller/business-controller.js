import businessService from "../service/business-service.js";

const registerBusinessController = async (req, res, next) => {
    try {
        const result = await businessService.registerBusiness(req.body, req.user);
        return res.status(201).json({
            status: "success",
            message: "Bisnis berhasil didaftarkan.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

export { registerBusinessController };
