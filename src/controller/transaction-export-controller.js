import transactionExportService from "../service/transaction-export-service.js";

const exportAccountingReportController = async (req, res, next) => {
    try {
        const file = await transactionExportService.exportAccountingReport(req.query, req.user);
        return res
            .status(200)
            .type(file.mime_type)
            .attachment(file.file_name)
            .send(file.content);
    } catch (error) {
        return next(error);
    }
};

export { exportAccountingReportController };
