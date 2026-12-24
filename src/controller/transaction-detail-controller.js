import transactionDetailService from "../service/transaction-detail-service.js";

const getTransactionDetailController = async (req, res, next) => {
    try {
        const result = await transactionDetailService.getTransactionDetail(req.params, req.user);
        return res.status(200).json({
            status: "success",
            message: "Detail transaksi berhasil diambil.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

export { getTransactionDetailController };
