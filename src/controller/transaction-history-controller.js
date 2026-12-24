import transactionHistoryService from "../service/transaction-history-service.js";

const getTransactionHistoryController = async (req, res, next) => {
    try {
        const result = await transactionHistoryService.getTransactionHistory(req.query, req.user);
        return res.status(200).json({
            status: "success",
            message: "Laporan dan riwayat transaksi berhasil diambil.",
            ...result
        });
    } catch (error) {
        return next(error);
    }
};

export { getTransactionHistoryController };
