import { randomBytes } from "node:crypto";
import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import { createTransactionBodySchema, createTransactionResponseSchema } from "../validation/transaction-validation.js";

const createTransaction = async (body, user) => {
    const businessId = user?.businesses_id;
    const userId = user?.user_id;
    const role = user?.role;
    if (!businessId || !userId || !role) {
        throw new ResponseError(401, "Unauthorization. Akses ditolak atau sesi login tidak valid.", "UNAUTHORIZED");
    }

    const payload = validate(createTransactionBodySchema, body, "Data transaksi tidak valid.");
    if (payload.items.length === 0) {
        throw new ResponseError(400, "Pilih minimal satu produk sebelum menyelesaikan transaksi.", "EMPTY_CART");
    }

    const products = [];
    const stockErrors = {};
    for (const item of payload.items) {
        const product = await db.orm.public.Product.where({ id: item.product_id, businessId }).first();
        if (!product || product.isActive === false) {
            throw new ResponseError(404, "Salah satu produk dalam daftar belanja tidak tersedia.", "PRODUCT_NOT_FOUND");
        }
        if (Number(product.stock) < item.quantity) {
            stockErrors[item.product_id] = [`Sisa stok ${product.name} hanya ${product.stock} unit.`];
        }
        products.push({ product, quantity: item.quantity });
    }
    if (Object.keys(stockErrors).length > 0) {
        throw new ResponseError(422, "Stok produk tidak mencukupi untuk jumlah yang diminta.", "INSUFFICIENT_STOCK", stockErrors);
    }

    const employee = role === "KARYAWAN"
        ? await db.orm.public.UserEmployee.where({ id: userId, businessId }).first()
        : null;
    const ownerId = employee?.ownerId ?? userId;
    const employeeId = employee?.id ?? userId;
    const totalAmount = products.reduce((sum, entry) => sum + Number(entry.product.price) * entry.quantity, 0);
    const transactionCode = randomBytes(4).toString("hex");
    const transaction = await db.orm.public.Transaction.create({
        businessId,
        OwnerId: ownerId,
        EmployeeId: employeeId,
        transactionCode,
        paymentMethod: payload.payment_method,
        totalAmount
    });

    for (const { product, quantity } of products) {
        await db.orm.public.TransactionItem.create({
            transactionId: transaction.id,
            productId: product.id,
            productName: product.name,
            unitPrice: Number(product.price),
            quantity,
            subtotal: Number(product.price) * quantity
        });
        await db.orm.public.Product.where({ id: product.id, businessId }).update({ stock: Number(product.stock) - quantity });
    }

    return validate(createTransactionResponseSchema, {
        transaction_id: transaction.id,
        transaction_code: transaction.transactionCode,
        total_amount: Number(transaction.totalAmount),
        created_at: transaction.createdAt
    }, "Data response transaksi tidak valid.");
};

export default { createTransaction };
