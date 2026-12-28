import request from "supertest";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { web } from "../src/application/web.js";
import { db } from "../src/application/database.js";
import * as validation from "../src/validation/validation.js";

jest.mock("../src/application/database.js", () => ({ db: { orm: { public: {} } } }));
jest.mock("../src/application/logging.js", () => ({ logger: { error: jest.fn() } }));

const date = "2026-12-20";
const password = "unit-password";
const hash = bcrypt.hashSync(password, 4);
const profile = { full_name: "Marco", phone_number: "081234567890", email: "new@gmail.com" };
const business = { business_name: "Kopi Senja", location: "Mataram" };
const login = { email: "owner@gmail.com", password, role: "OWNER" };
const employee = { full_name: "Alexis Pratama", phone_number: profile.phone_number, password };
const product = { name: "Produk Uji A", stock: 6, price: 10000, product_code: "445566",
    custom_attributes: { expired_date: "2027-11-30", rack_location: "B-04" } };
const fields = { custom_fields: [
    { key: "expired_date", label: "Tanggal Kadaluarsa", type: "date", required: false },
    { key: "rack_location", label: "Kode Rak", type: "string", required: false }
] };
const products = "/businesses/A/products";
const schema = products + "/schema";
const report = "/transactions/export?date=" + date + "&format=";
const sale = { id: "tx", businessId: "A", OwnerId: "owner", EmployeeId: "emp",
    transactionCode: "abc12345", paymentMethod: "CASH", totalAmount: 20000, createdAt: new Date(date) };
const originalSecret = process.env.JWT_SECRET;
let rows, operations, failure;

beforeEach(() => {
    process.env.JWT_SECRET = "notion-unit-only";
    operations = [];
    failure = null;
    rows = {
        UserOwner: [{ id: "owner", email: login.email, password: hash, fullName: "Marco", employeeCode: "12345678" }],
        Business: [{ id: "A", ownerId: "owner", businessName: "Old", category: "FARMASI" },
            { id: "B", ownerId: "other" }],
        UserEmployee: [{ id: "emp", businessId: "A", ownerId: "owner", fullName: "Alexis",
            idEmployees: "old123", phoneNumber: "081234567891" }, { id: "foreign", businessId: "B", ownerId: "other" }],
        ProductCustomField: [{ businessId: "B", fieldKey: "private", label: "Private",
            fieldType: "STRING", isRequired: false }],
        Product: [{ id: "p", businessId: "A", productCode: "123456", name: "Kopi", stock: 6, price: 10000 },
            { id: "foreign", businessId: "B" }],
        Transaction: [sale, { ...sale, id: "foreign", businessId: "B", OwnerId: "other" }],
        TransactionItem: [{ transactionId: "tx", productId: "sold", productName: "Kopi",
            unitPrice: 10000, quantity: 2, subtotal: 20000 }]
    };
    for (const table of Object.keys(rows)) {
        const operation = (method, run) => async (...args) => {
            const name = table + "." + method;
            operations.push(name);
            if (name === failure) throw new Error("simulated database failure");
            return run(...args);
        };
        db.orm.public[table] = {
            create: operation("create", values => {
                const row = { id: "new" + rows[table].length, createdAt: new Date(date), ...values };
                rows[table].push(row);
                return row;
            }),
            where(filter) {
                const matches = row => Object.entries(filter).every(([key, value]) => row[key] === value);
                return {
                    all: operation("all", () => rows[table].filter(matches)),
                    first: operation("first", () => rows[table].find(matches) ?? null),
                    update: operation("update", values => Object.assign(rows[table].find(matches), values)),
                    delete: operation("delete", () => { rows[table] = rows[table].filter(row => !matches(row)); })
                };
            }
        };
    }
});
afterEach(() => {
    jest.restoreAllMocks();
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
});

function call(method, path, body, role = "OWNER") {
    const req = request(web)[method]("/v1" + path);
    if (role && (!path.startsWith("/auth/") || path === "/auth/refresh-token")) {
        const token = jwt.sign({ role, user_id: role === "OWNER" ? "owner" : "emp",
            businesses_id: path === "/businesses/register" ? null : "A" }, process.env.JWT_SECRET, { expiresIn: "1h" });
        req.set("Cookie", "refresh_token=" + token);
        if (!path.startsWith("/auth/")) req.set("Authorization", "Bearer " + token);
    }
    return body ? req.send(body) : req;
}

test.each([
    ["026", "post", "/auth/register/owner", { ...profile, password, full_name: {} }, 400, "INVALID_INPUT"],
    ["036", "post", "/auth/login", { ...login, email: "" }, 422, "VALIDATION_ERROR"],
    ["039", "post", "/auth/refresh-token", null, 401, "UNAUTHORIZED"],
    ["045", "get", "/businesses/%20/products/schema", null, 422, "VALIDATION_ERROR"],
    ["049", "post", "/businesses/%20/products/schema", fields, 422, "VALIDATION_ERROR"],
    ["053", "put", "/businesses/B/products/schema", fields, 403],
    ["066", "post", "/businesses/B/products", product, 403],
    ["070", "put", "/businesses/B/products/foreign", product, 403],
    ["073", "delete", "/businesses/B/products/foreign", null, 403],
    ["080", "put", "/employees/emp", { ...employee, phone_number: "" }, 422, "VALIDATION_ERROR"],
    ["084", "delete", "/employees/foreign", null, 404, "EMPLOYEE_NOT_FOUND"],
    ["088", "get", "/transactions?start_date=2026-12-21&end_date=2026-12-20", null, 400, "INVALID_DATE_RANGE"],
    ["091", "get", "/transactions/%20", null, 422, "VALIDATION_ERROR"],
    ["092", "get", "/transactions/foreign", null, 404, "TRANSACTION_NOT_FOUND"],
    ["100", "patch", "/profile", profile, 401, "UNAUTHENTICATED"],
    ["101", "patch", "/profile", { ...profile, email: "" }, 422, "VALIDATION_ERROR"],
    ["104", "patch", "/businesses/current", business, 401, "UNAUTHENTICATED"]
])("API-%s %s %s rejects without mutation", async (id, method, path, body, status, code = undefined) => {
    if (id === "039") rows.UserOwner = [];
    const before = JSON.stringify(rows);
    const res = await call(method, path, body, ["100", "104"].includes(id) ? null : "OWNER");
    expect(res.status).toBe(status);
    expect(res.body.status).toBe("error");
    if (code) expect(res.body.code).toBe(code);
    if (id === "088") expect(res.body.message).toBe("Tanggal mulai tidak boleh lebih besar dari tanggal akhir.");
    if (id === "026") expect(res.body.message).toBe("Data yang dimasukkan tidak valid");
    expect(res.body.data).toBeUndefined();
    expect(res.headers["set-cookie"]).toBeUndefined();
    expect(JSON.stringify(rows) === before).toBe(true);
    if (!["039", "084", "092"].includes(id)) expect(operations).toEqual([]);
});

test("API-042 dashboard filters business and date", async () => {
    rows.Transaction = [sale, { ...sale, id: "two", totalAmount: 10000 },
        { ...sale, id: "old", createdAt: new Date("2026-12-19"), totalAmount: 5000 },
        { ...sale, id: "other", businessId: "B", totalAmount: 40000 }];
    const res = await call("get", "/dashboard/summary?date=" + date);
    expect(res.status).toBe(200);
    expect(res.body.data.sales_summary).toEqual({ total_transactions: 2, total_revenue: 30000 });
});

test.each([
    ["059", products, "Product"], ["075", "/employees", "UserEmployee"],
    ["089", "/transactions?date=" + date + "&page=1&limit=20", "Transaction"]
])("API-%s empty %s follows diagram error branch", async (_, path, table) => {
    rows[table] = [];
    const res = await call("get", path);
    expect(operations).toContain(table + ".all");
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(res.body.status).toBe("error");
});

test.each([["093", "csv", "text/csv"], ["094", "pdf", "application/pdf"]])(
    "API-%s %s contains the 20000 sale", async (_, format, mime) => {
        const res = await call("get", report + format);
        expect(res.status).toBe(200);
        expect(res.type).toBe(mime);
        expect(res.headers["content-disposition"]).toContain("laporan-pembukuan-" + date + "." + format);
        const content = format === "csv" ? res.text : res.body.toString("latin1");
        expect(content).toMatch(/abc12345.*Kopi.*20000/);
        if (format === "pdf") expect(content).toMatch(/^%PDF-/);
    });

test.each([
    ["097", "Transaction.all", "get", report + "csv"],
    ["163", "ProductCustomField.delete", "put", schema, fields],
    ["165", "Product.all", "get", products],
    ["168", "Product.update", "put", products + "/p", product],
    ["170", "Product.delete", "delete", products + "/p"],
    ["176", "UserEmployee.update", "put", "/employees/emp", employee],
    ["178", "UserEmployee.delete", "delete", "/employees/emp"],
    ["184", "UserOwner.update", "patch", "/profile", profile],
    ["186", "Business.update", "patch", "/businesses/current", business],
    ["189", "UserOwner.update", "patch", "/profile/password", { current_password: password, new_password: "different123" }]
])("API-%s failure at %s", async (_, operation, method, path, body = null) => {
    failure = operation;
    if (operation === "ProductCustomField.delete") {
        rows.ProductCustomField.push({ businessId: "A", fieldKey: "rack_location",
            label: "Rak", fieldType: "STRING", isRequired: false });
    }
    const before = JSON.stringify(rows);
    const res = await call(method, path, body);
    expect(operations.at(-1)).toBe(operation);
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ status: "error", code: "INTERNAL_SERVER_ERROR" });
    expect(res.headers["content-disposition"]).toBeUndefined();
    expect(JSON.stringify(rows) === before).toBe(true);
});

// Corrupt a valid result just before Joi runs. Keep the real validator and write path.
test.each([
    ["153", "post", "/auth/register/owner", "user_id", { ...profile, password }, "UserOwner.create"],
    ["154", "post", "/businesses/register", "business_id", { ...business, category: "FARMASI", owner_id: "owner" }, "Business.create"],
    ["155", "post", "/auth/login", "access_token", login],
    ["156", "post", "/auth/refresh-token", "access_token"],
    ["160", "get", "/dashboard/summary?date=" + date, "sales_summary"],
    ["161", "get", schema, "core_fields"],
    ["162", "post", schema, "custom_fields", fields, "ProductCustomField.create"],
    ["164", "put", schema, "custom_fields", fields, "ProductCustomField.create"],
    ["166", "get", products, "meta"],
    ["167", "post", products, "id", product, "Product.create"],
    ["169", "put", products + "/p", "id", product, "Product.update"],
    ["171", "delete", products + "/p", "status", null, "Product.delete"],
    ["172", "get", "/employees", "data"],
    ["174", "post", "/employees", "id", { ...employee, id_employees: "12eer45545" }, "UserEmployee.create"],
    ["177", "put", "/employees/emp", "id", employee, "UserEmployee.update"],
    ["179", "delete", "/employees/emp", "status", null, "UserEmployee.delete"],
    ["180", "post", "/transactions", "transaction_id", {
        items: [{ product_id: "p", quantity: 2 }], payment_method: "CASH"
    }, "Product.update"],
    ["181", "get", "/transactions", "summary"],
    ["182", "get", "/transactions/tx", "items"],
    ["183", "get", report + "csv", "mime_type"],
    ["185", "patch", "/profile", "id", profile, "UserOwner.update"],
    ["187", "patch", "/businesses/current", "business_id", business, "Business.update"],
    ["190", "patch", "/profile/password", "status", { current_password: password, new_password: "different123" }, "UserOwner.update"]
])("API-%s %s %s rejects corrupt %s", async (id, method, path, field, body = null, write = null) => {
    if (id === "154") rows.Business = [];
    const real = validation.validate;
    let injected = false;
    jest.spyOn(validation, "validate").mockImplementation((schema, value, message) => {
        if (write && !operations.includes(write)) return real(schema, value, message);
        const list = field === "data" && Array.isArray(value);
        if (!list && !Object.hasOwn(value, field)) return real(schema, value, message);
        real(schema, value, message);
        injected = true;
        return real(schema, list ? {} : { ...value, [field]: null }, message);
    });
    const res = await call(method, path, body, id === "180" ? "KARYAWAN" : "OWNER");
    if (write) expect(operations).toContain(write);
    expect(injected).toBe(true);
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ status: "error", code: "VALIDATION_ERROR" });
    expect(res.body.errors).toHaveProperty(field === "data" ? "body" : field);
    expect(res.body.data).toBeUndefined();
    expect(res.headers["content-disposition"]).toBeUndefined();
    expect(res.headers["set-cookie"]).toBeUndefined();
});

// Notion marks Google as deferred. Enable these contracts with the provider fixture.
const googleTest = process.env.TEST_GOOGLE_ID_TOKEN ? test : test.skip;
googleTest("API-037 first Google login", async () => {
    const res = await call("post", "/auth/google", { id_token: process.env.TEST_GOOGLE_ID_TOKEN });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "success", data: {
        is_new_user: true, user: expect.any(Object), access_token: expect.any(String)
    } });
});
googleTest("API-038 invalid Google token", async () => {
    const res = await call("post", "/auth/google", { id_token: "invalid" });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ status: "error", code: "INVALID_GOOGLE_TOKEN",
        message: "Gagal memverifikasi akun Google. Silakan coba lagi." });
    expect(operations).toEqual([]);
});
