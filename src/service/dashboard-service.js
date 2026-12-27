import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import { toDateString } from "../helper/date-helper.js";
import {
    dashboardSummaryQuerySchema,
    dashboardSummaryResponseSchema
} from "../validation/dashboard-validation.js";

const getSummary = async (query, user) => {
    const { error, value } = dashboardSummaryQuerySchema.validate(query, {
        abortEarly: false,
        allowUnknown: false
    });

    if (error) {
        throw new ResponseError(
            400,
            "Format tanggal harus YYYY-MM-DD.",
            "INVALID_DATE_FORMAT"
        );
    }

    const userId = String(user?.user_id ?? "").trim();
    if (!userId) {
        throw new ResponseError(
            401,
            "Sesi login Anda telah berakhir. Silakan login kembali.",
            "UNAUTHENTICATED"
        );
    }

    const businessId = user?.businesses_id;
    if (!businessId) {
        throw new ResponseError(
            401,
            "Sesi login Anda telah berakhir. Silakan login kembali.",
            "UNAUTHENTICATED"
        );
    }

    const transactions = await db.orm.public.Transaction
        .where({ businessId })
        .all();

    const filteredTransactions = (transactions ?? []).filter(
        (trx) => toDateString(trx.createdAt) === value.date
    );

    if (filteredTransactions.length === 0) {
        throw new ResponseError(404, "Data not found", "NOT_FOUND");
    }

    const totalTransactions = filteredTransactions.length;
    const totalRevenue = filteredTransactions.reduce(
        (sum, trx) => sum + Number(trx.totalAmount ?? 0),
        0
    );

    const responseData = {
        date: value.date,
        sales_summary: {
            total_transactions: totalTransactions,
            total_revenue: totalRevenue
        }
    };

    return validate(
        dashboardSummaryResponseSchema,
        responseData,
        "Data response ringkasan dashboard tidak valid."
    );
};

export default { getSummary };
