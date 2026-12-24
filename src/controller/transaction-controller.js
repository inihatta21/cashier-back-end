import transactionService from "../service/transaction-service.js";

const createTransactionController = async (req, res, next) => {
    try {
        const result = await transactionService.createTransaction(req.body, req.user);
        return res.status(201).json({
            status: "success",
            message: "Transaksi berhasil dicatat.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

export { createTransactionController };
