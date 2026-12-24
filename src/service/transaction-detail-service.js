import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import { transactionDetailParamsSchema, transactionDetailResponseSchema } from "../validation/transaction-detail-validation.js";

const getTransactionDetail = async (params, user) => {
    const userId = user?.user_id;
    const businessId = user?.businesses_id;
    const role = user?.role;
    if (!userId || !businessId || !role) {
        throw new ResponseError(401, "Unauthorization. Akses ditolak atau sesi login tidak valid.", "UNAUTHORIZED");
    }
    const { transaction_id: transactionId } = validate(
        transactionDetailParamsSchema,
        params,
        "Parameter transaksi tidak valid."
    );

    let ownerId = userId;
    if (role === "KARYAWAN") {
        const employee = await db.orm.public.UserEmployee.where({ id: userId, businessId }).first();
        if (!employee) {
            throw new ResponseError(403, "Anda tidak memiliki akses ke transaksi bisnis ini.", "FORBIDDEN_ACCESS");
        }
        ownerId = employee.ownerId;
    } else if (role !== "OWNER") {
        throw new ResponseError(403, "Anda tidak memiliki akses ke transaksi bisnis ini.", "FORBIDDEN_ACCESS");
    }

    const transaction = await db.orm.public.Transaction
        .where({ id: transactionId, businessId, OwnerId: ownerId })
        .first();
    if (!transaction) {
        throw new ResponseError(404, "Detail transaksi tidak ditemukan.", "TRANSACTION_NOT_FOUND");
    }

    const [items, cashierEmployee, cashierOwner] = await Promise.all([
        db.orm.public.TransactionItem.where({ transactionId }).all(),
        db.orm.public.UserEmployee.where({ id: transaction.EmployeeId, businessId }).first(),
        db.orm.public.UserOwner.where({ id: transaction.OwnerId }).first()
    ]);
    const cashierName = cashierEmployee?.fullName ?? cashierOwner?.fullName;
    const data = {
        transaction_id: transaction.id,
        transaction_code: transaction.transactionCode,
        cashier_name: cashierName,
        payment_method: transaction.paymentMethod,
        total_amount: Number(transaction.totalAmount),
        created_at: new Date(transaction.createdAt).toISOString(),
        items: (items ?? []).map((item) => ({
            product_id: item.productId,
            name: item.productName,
            unit_price: Number(item.unitPrice),
            quantity: Number(item.quantity),
            subtotal: Number(item.subtotal)
        }))
    };
    return validate(transactionDetailResponseSchema, data, "Data response detail transaksi tidak valid.");
};

export default { getTransactionDetail };
