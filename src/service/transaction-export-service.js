import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import { transactionExportQuerySchema, transactionExportFileSchema } from "../validation/transaction-export-validation.js";

const escapeCsv = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;

const createPdf = (lines) => {
    const textCommands = lines.slice(0, 42).map((line, index) =>
        `BT /F1 10 Tf 48 ${790 - index * 17} Td (${String(line).replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)").replace(/[^\x20-\x7E]/g, "?")}) Tj ET`
    ).join("\n");
    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        `<< /Length ${Buffer.byteLength(textCommands)} >>\nstream\n${textCommands}\nendstream`
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (let i = 0; i < objects.length; i += 1) {
        offsets.push(Buffer.byteLength(pdf));
        pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    }
    const xrefOffset = Buffer.byteLength(pdf);
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return Buffer.from(pdf);
};

const exportAccountingReport = async (query, user) => {
    const userId = user?.user_id;
    const businessId = user?.businesses_id;
    if (!userId || !businessId || !user?.role) {
        throw new ResponseError(401, "Unauthorization. Akses ditolak atau sesi login tidak valid.", "UNAUTHORIZED");
    }
    if (user.role !== "OWNER") {
        throw new ResponseError(403, "Hanya Owner yang dapat mengunduh laporan pembukuan.", "FORBIDDEN_ACCESS");
    }

    const { error, value } = transactionExportQuerySchema.validate(query, {
        abortEarly: false,
        allowUnknown: false
    });
    if (error) {
        throw new ResponseError(400, "Tanggal laporan wajib menggunakan format YYYY-MM-DD.", "INVALID_DATE_RANGE");
    }
    if (!['csv', 'pdf'].includes(value.format.toLowerCase())) {
        throw new ResponseError(400, "Format export hanya mendukung CSV atau PDF.", "UNSUPPORTED_EXPORT_FORMAT");
    }
    const date = new Date(`${value.date}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value.date) {
        throw new ResponseError(400, "Tanggal laporan wajib menggunakan format YYYY-MM-DD.", "INVALID_DATE_RANGE");
    }

    const transactions = await db.orm.public.Transaction.where({ businessId, OwnerId: userId }).all();
    const selected = (transactions ?? []).filter((transaction) =>
        new Date(transaction.createdAt).toISOString().slice(0, 10) === value.date
    );
    if (selected.length === 0) {
        throw new ResponseError(404, "Tidak ada data transaksi pada tanggal yang dipilih untuk diunduh.", "NO_DATA_TO_EXPORT");
    }

    const rows = [];
    for (const transaction of selected) {
        const items = await db.orm.public.TransactionItem.where({ transactionId: transaction.id }).all();
        rows.push({
            code: transaction.transactionCode,
            items: (items ?? []).map((item) => `${item.productName} (${item.quantity})`).join(", "),
            amount: Number(transaction.totalAmount),
            time: new Date(transaction.createdAt).toISOString().slice(11, 16)
        });
    }
    const fileName = `laporan-pembukuan-${value.date}.${value.format.toLowerCase()}`;
    const mimeType = value.format.toLowerCase() === "csv" ? "text/csv" : "application/pdf";
    const content = value.format.toLowerCase() === "csv"
        ? Buffer.from([
            ["Kode Transaksi", "Rincian Produk", "Total", "Waktu"].map(escapeCsv).join(","),
            ...rows.map((row) => [row.code, row.items, row.amount, row.time].map(escapeCsv).join(","))
        ].join("\r\n"), "utf8")
        : createPdf([
            `Laporan Pembukuan - ${value.date}`,
            "Kode Transaksi | Rincian Produk | Total | Waktu",
            ...rows.map((row) => `${row.code} | ${row.items} | ${row.amount} | ${row.time}`)
        ]);

    return validate(transactionExportFileSchema, {
        file_name: fileName,
        mime_type: mimeType,
        content
    }, "File laporan transaksi tidak valid.");
};

export default { exportAccountingReport };
