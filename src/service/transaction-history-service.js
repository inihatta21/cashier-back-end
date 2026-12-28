import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import { transactionHistoryQuerySchema, transactionHistoryResponseSchema } from "../validation/transaction-history-validation.js";

const getTransactionHistory = async (query, user) => {
    const userId = user?.user_id;
    const businessId = user?.businesses_id;
    const role = user?.role;
    if (!userId || !businessId || !role) {
        throw new ResponseError(401, "Unauthorization. Akses ditolak atau sesi login tidak valid.", "UNAUTHORIZED");
    }

    const { error, value } = transactionHistoryQuerySchema.validate(query, {
        abortEarly: false,
        allowUnknown: false,
        convert: true
    });
    if (error) {
        throw new ResponseError(400, "Format filter transaksi tidak valid.", "INVALID_DATE_RANGE");
    }
    for (const day of [value.date, value.start_date, value.end_date].filter(Boolean)) {
        const date = new Date(day);
        if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
            throw new ResponseError(400, "Format filter transaksi tidak valid.", "INVALID_DATE_RANGE");
        }
    }

    if (value.start_date && value.start_date > value.end_date) {
        throw new ResponseError(400, "Tanggal mulai tidak boleh lebih besar dari tanggal akhir.", "INVALID_DATE_RANGE");
    }

    let ownerId = userId;
    if (role === "KARYAWAN") {
        const employee = await db.orm.public.UserEmployee.where({ id: userId, businessId }).first();
        if (!employee) {
            throw new ResponseError(403, "Anda tidak memiliki akses ke riwayat transaksi bisnis ini.", "FORBIDDEN_ACCESS");
        }
        ownerId = employee.ownerId;
    } else if (role !== "OWNER") {
        throw new ResponseError(403, "Anda tidak memiliki akses ke riwayat transaksi bisnis ini.", "FORBIDDEN_ACCESS");
    }

    const rows = await db.orm.public.Transaction.where({ businessId, OwnerId: ownerId }).all();
    const filtered = (rows ?? [])
        .filter(transaction => {
            const day = new Date(transaction.createdAt).toISOString().slice(0, 10);
            if (value.date) return day === value.date;
            return !value.start_date || (day >= value.start_date && day <= value.end_date);
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    if ((value.date || value.start_date) && filtered.length === 0) {
        throw new ResponseError(404, "Data transaksi tidak ditemukan.", "NOT_FOUND");
    }
    const totalRevenue = filtered.reduce((sum, transaction) => sum + Number(transaction.totalAmount ?? 0), 0);
    const offset = (value.page - 1) * value.limit;
    const pageRows = filtered.slice(offset, offset + value.limit);

    const data = [];
    for (const transaction of pageRows) {
        const items = await db.orm.public.TransactionItem.where({ transactionId: transaction.id }).all();
        const itemNames = (items ?? []).map((item) => `${item.productName} (${item.quantity})`);
        const itemsSummary = itemNames.length > 2
            ? `${itemNames.slice(0, 2).join(", ")}...`
            : itemNames.join(", ");
        const createdAt = new Date(transaction.createdAt);
        data.push({
            id: transaction.id,
            transaction_code: transaction.transactionCode,
            items_summary: itemsSummary,
            total_amount: Number(transaction.totalAmount),
            time: createdAt.toISOString().slice(11, 16),
            created_at: createdAt.toISOString()
        });
    }

    return validate(transactionHistoryResponseSchema, {
        summary: {
            total_revenue: totalRevenue,
            total_transactions: filtered.length,
            net_income: totalRevenue
        },
        data
    }, "Data response riwayat transaksi tidak valid.");
};

export default { getTransactionHistory };
