import dashboardService from "../service/dashboard-service.js";

const getDashboardSummaryController = async (req, res, next) => {
    try {
        const result = await dashboardService.getSummary(req.query, req.user);
        return res.status(200).json({
            status: "success",
            message: "Ringkasan dashboard berhasil diambil.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

export { getDashboardSummaryController };
