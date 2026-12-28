import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import {
    productSchemaParamsSchema,
    productSchemaResponseSchema,
    customFieldsBodySchema,
    customFieldsResponseSchema,
    getProductsQuerySchema,
    productItemSchema,
    getProductsResponseSchema,
    createProductBodySchema,
    productIdParamsSchema
} from "../validation/product-validation.js";

const CORE_FIELDS = [
    { key: "product_code", label: "ID Produk", type: "string", required: true },
    { key: "name", label: "Nama Produk", type: "string", required: true },
    { key: "stock", label: "Stok", type: "integer", required: true },
    { key: "price", label: "Harga", type: "number", required: true }
];

const getProductSchema = async (params, user) => {
    const tokenBusinessId = user?.businesses_id;
    if (!tokenBusinessId) {
        throw new ResponseError(
            401,
            "Unauthorization. Akses ditolak atau sesi login tidak valid.",
            "UNAUTHORIZED"
        );
    }

    const { business_id: businessId } = validate(
        productSchemaParamsSchema,
        params,
        "Parameter bisnis tidak valid."
    );

    if (businessId !== tokenBusinessId) {
        throw new ResponseError(
            403,
            "Anda tidak memiliki akses ke bisnis ini.",
            "BUSINESS_ACCESS_DENIED"
        );
    }

    const business = await db.orm.public.Business
        .where({ id: businessId })
        .first();

    if (!business) {
        throw new ResponseError(
            404,
            "Data bisnis tidak ditemukan.",
            "BUSINESS_NOT_FOUND"
        );
    }

    const customFieldRows = await db.orm.public.ProductCustomField
        .where({ businessId })
        .all();

    const customFields = (customFieldRows ?? []).map((field) => ({
        key: field.fieldKey,
        label: field.label,
        type: String(field.fieldType).toLowerCase(),
        required: Boolean(field.isRequired)
    }));

    const responseData = {
        category: business.category,
        core_fields: CORE_FIELDS,
        custom_fields: customFields
    };

    return validate(
        productSchemaResponseSchema,
        responseData,
        "Data response skema produk tidak valid."
    );
};

const addCustomFields = async (params, body, user) => {
    const tokenBusinessId = user?.businesses_id;
    const role = user?.role;
    if (!tokenBusinessId || !role) {
        throw new ResponseError(
            401,
            "Unauthorization. Akses ditolak atau sesi login tidak valid.",
            "UNAUTHORIZED"
        );
    }

    const { business_id: businessId } = validate(
        productSchemaParamsSchema,
        params,
        "Parameter bisnis tidak valid."
    );

    if (businessId !== tokenBusinessId || role !== "OWNER") {
        throw new ResponseError(
            403,
            "Anda tidak memiliki izin untuk mengubah struktur kolom produk bisnis ini.",
            "FORBIDDEN_ACCESS"
        );
    }

    const payload = validate(
        customFieldsBodySchema,
        body,
        "Definisi kolom kustom tidak valid."
    );

    const createdFields = [];
    for (const field of payload.custom_fields) {
        const created = await db.orm.public.ProductCustomField.create({
            businessId,
            fieldKey: field.key,
            label: field.label,
            fieldType: field.type.toUpperCase(),
            isRequired: field.required
        });
        createdFields.push({
            key: created.fieldKey,
            label: created.label,
            type: String(created.fieldType).toLowerCase(),
            required: Boolean(created.isRequired)
        });
    }

    return validate(
        customFieldsResponseSchema,
        { custom_fields: createdFields },
        "Data response kolom kustom tidak valid."
    );
};

const updateCustomFields = async (params, body, user) => {
    const tokenBusinessId = user?.businesses_id;
    const role = user?.role;
    if (!tokenBusinessId || !role) {
        throw new ResponseError(
            401,
            "Unauthorization. Akses ditolak atau sesi login tidak valid.",
            "UNAUTHORIZED"
        );
    }

    const { business_id: businessId } = validate(
        productSchemaParamsSchema,
        params,
        "Parameter bisnis tidak valid."
    );

    if (businessId !== tokenBusinessId || role !== "OWNER") {
        throw new ResponseError(
            403,
            "Anda tidak memiliki izin untuk mengubah struktur kolom produk bisnis ini.",
            "FORBIDDEN_ACCESS"
        );
    }

    const payload = validate(
        customFieldsBodySchema,
        body,
        "Definisi kolom kustom tidak valid."
    );

    await db.orm.public.ProductCustomField
        .where({ businessId })
        .delete();

    const updatedFields = [];
    for (const field of payload.custom_fields) {
        const created = await db.orm.public.ProductCustomField.create({
            businessId,
            fieldKey: field.key,
            label: field.label,
            fieldType: field.type.toUpperCase(),
            isRequired: field.required
        });
        updatedFields.push({
            key: created.fieldKey,
            label: created.label,
            type: String(created.fieldType).toLowerCase(),
            required: Boolean(created.isRequired)
        });
    }

    return validate(
        customFieldsResponseSchema,
        { custom_fields: updatedFields },
        "Data response kolom kustom tidak valid."
    );
};

const getProducts = async (params, query, user) => {
    const tokenBusinessId = user?.businesses_id;
    if (!tokenBusinessId) {
        throw new ResponseError(
            401,
            "Unauthorization. Akses ditolak atau sesi login tidak valid.",
            "UNAUTHORIZED"
        );
    }

    const { business_id: businessId } = validate(
        productSchemaParamsSchema,
        params,
        "Parameter bisnis tidak valid."
    );

    if (businessId !== tokenBusinessId) {
        throw new ResponseError(
            403,
            "Anda tidak memiliki akses ke produk pada bisnis ini.",
            "BUSINESS_ACCESS_DENIED"
        );
    }

    const queryResult = getProductsQuerySchema.validate(query, {
        abortEarly: false,
        allowUnknown: false
    });

    if (queryResult.error) {
        const errors = {};
        for (const detail of queryResult.error.details) {
            const key = detail.path.join(".") || "query";
            if (!errors[key]) errors[key] = [];
            errors[key].push(detail.message);
        }
        throw new ResponseError(
            400,
            "Parameter pencarian atau filter stok tidak valid.",
            "INVALID_QUERY_PARAM",
            errors
        );
    }

    const { search, page, limit, stock_status: stockStatus } = queryResult.value;

    const business = await db.orm.public.Business
        .where({ id: businessId })
        .first();

    if (!business) {
        throw new ResponseError(
            404,
            "Bisnis tidak ditemukan.",
            "BUSINESS_NOT_FOUND"
        );
    }

    const rows = await db.orm.public.Product
        .where({ businessId })
        .all();

    let filtered = rows ?? [];

    if (search) {
        const keyword = search.toLowerCase();
        filtered = filtered.filter((p) => String(p.name ?? "").toLowerCase().includes(keyword));
    }

    if (stockStatus && stockStatus !== "ALL") {
        if (stockStatus === "AVAILABLE") {
            filtered = filtered.filter((p) => Number(p.stock) > 0);
        } else if (stockStatus === "LOW_STOCK") {
            filtered = filtered.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5);
        } else if (stockStatus === "OUT_OF_STOCK") {
            filtered = filtered.filter((p) => Number(p.stock) === 0);
        }
    }

    const totalItems = filtered.length;
    if (totalItems === 0) {
        throw new ResponseError(404, "Data produk tidak ditemukan.", "NOT_FOUND");
    }
    const totalPages = Math.ceil(totalItems / limit);
    const start = (page - 1) * limit;
    const paged = filtered.slice(start, start + limit);

    const data = paged.map((p) => ({
        id: p.id,
        business_id: p.businessId,
        product_code: p.productCode,
        name: p.name,
        stock: Number(p.stock),
        price: Number(p.price),
        custom_attributes: p.customAttributes ?? {}
    }));

    return validate(
        getProductsResponseSchema,
        {
            data,
            meta: {
                current_page: page,
                total_pages: totalPages,
                total_items: totalItems
            }
        },
        "Data response daftar produk tidak valid."
    );
};

const createProduct = async (params, body, user) => {
    const tokenBusinessId = user?.businesses_id;
    const role = user?.role;
    if (!tokenBusinessId || !role) {
        throw new ResponseError(
            401,
            "Unauthorization. Akses ditolak atau sesi login tidak valid.",
            "UNAUTHORIZED"
        );
    }

    const { business_id: businessId } = validate(
        productSchemaParamsSchema,
        params,
        "Parameter bisnis tidak valid."
    );

    if (businessId !== tokenBusinessId || role !== "OWNER") {
        throw new ResponseError(
            403,
            "Anda tidak memiliki izin untuk menambah produk pada bisnis ini.",
            "FORBIDDEN_ACCESS"
        );
    }

    const payload = validate(
        createProductBodySchema,
        body,
        "Periksa kembali data produk yang Anda masukkan."
    );

    const existing = await db.orm.public.Product
        .where({ businessId, productCode: payload.product_code })
        .first();

    if (existing) {
        throw new ResponseError(
            409,
            "ID/Kode produk sudah digunakan pada bisnis ini.",
            "DUPLICATE_PRODUCT_CODE"
        );
    }

    const created = await db.orm.public.Product.create({
        businessId,
        productCode: payload.product_code,
        name: payload.name,
        stock: payload.stock,
        price: payload.price,
        customAttributes: payload.custom_attributes ?? {},
        isActive: true
    });

    const responseData = {
        id: created.id,
        business_id: created.businessId,
        product_code: created.productCode,
        name: created.name,
        stock: Number(created.stock),
        price: Number(created.price),
        custom_attributes: created.customAttributes ?? {}
    };

    return validate(
        productItemSchema,
        responseData,
        "Data response produk tidak valid."
    );
};

const updateProduct = async (params, body, user) => {
    const tokenBusinessId = user?.businesses_id;
    const role = user?.role;
    if (!tokenBusinessId || !role) {
        throw new ResponseError(
            401,
            "Unauthorization. Akses ditolak atau sesi login tidak valid.",
            "UNAUTHORIZED"
        );
    }

    const { business_id: businessId, product_id: productId } = validate(
        productIdParamsSchema,
        params,
        "Parameter bisnis atau produk tidak valid."
    );

    if (businessId !== tokenBusinessId || role !== "OWNER") {
        throw new ResponseError(
            403,
            "Anda tidak memiliki izin untuk mengubah produk pada bisnis ini.",
            "FORBIDDEN_ACCESS"
        );
    }

    const payload = validate(
        createProductBodySchema,
        body,
        "Data perubahan produk tidak valid."
    );

    const existingProduct = await db.orm.public.Product
        .where({ id: productId, businessId })
        .first();

    if (!existingProduct) {
        throw new ResponseError(
            404,
            "Produk tidak ditemukan pada bisnis ini.",
            "PRODUCT_NOT_FOUND"
        );
    }

    const duplicateCode = await db.orm.public.Product
        .where({ businessId, productCode: payload.product_code })
        .first();

    if (duplicateCode && duplicateCode.id !== productId) {
        throw new ResponseError(
            409,
            "ID/Kode produk sudah dipakai produk lain.",
            "DUPLICATE_PRODUCT_CODE"
        );
    }

    const updated = await db.orm.public.Product
        .where({ id: productId, businessId })
        .update({
            productCode: payload.product_code,
            name: payload.name,
            stock: payload.stock,
            price: payload.price,
            customAttributes: payload.custom_attributes ?? {}
        });

    const responseData = {
        id: updated?.id ?? productId,
        business_id: updated?.businessId ?? businessId,
        product_code: updated?.productCode ?? payload.product_code,
        name: updated?.name ?? payload.name,
        stock: Number(updated?.stock ?? payload.stock),
        price: Number(updated?.price ?? payload.price),
        custom_attributes: updated?.customAttributes ?? payload.custom_attributes ?? {}
    };

    return validate(
        productItemSchema,
        responseData,
        "Data response produk tidak valid."
    );
};

const deleteProduct = async (params, user) => {
    const tokenBusinessId = user?.businesses_id;
    const role = user?.role;
    if (!tokenBusinessId || !role) {
        throw new ResponseError(
            401,
            "Unauthorization. Akses ditolak atau sesi login tidak valid.",
            "UNAUTHORIZED"
        );
    }

    const { business_id: businessId, product_id: productId } = validate(
        productIdParamsSchema,
        params,
        "Parameter bisnis atau produk tidak valid."
    );

    if (businessId !== tokenBusinessId || role !== "OWNER") {
        throw new ResponseError(
            403,
            "Anda tidak memiliki izin untuk menghapus produk pada bisnis ini.",
            "FORBIDDEN_ACCESS"
        );
    }

    const existingProduct = await db.orm.public.Product
        .where({ id: productId, businessId })
        .first();

    if (!existingProduct) {
        throw new ResponseError(
            404,
            "Produk tidak ditemukan atau sudah dihapus.",
            "PRODUCT_NOT_FOUND"
        );
    }

    const usedInTransaction = await db.orm.public.TransactionItem
        .where({ productId })
        .first();

    if (usedInTransaction) {
        throw new ResponseError(
            409,
            "Produk tidak dapat dihapus karena sudah memiliki riwayat transaksi. Nonaktifkan atau ubah stok menjadi 0.",
            "PRODUCT_IN_USE"
        );
    }

    await db.orm.public.Product
        .where({ id: productId, businessId })
        .delete();
};

export default {
    getProductSchema,
    addCustomFields,
    updateCustomFields,
    getProducts,
    createProduct,
    updateProduct,
    deleteProduct
};
