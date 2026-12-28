import { successResponse } from "../validation/success-response.js";
import productService from "../service/product-service.js";

const getProductSchemaController = async (req, res, next) => {
    try {
        const result = await productService.getProductSchema(req.params, req.user);
        return res.status(200).json({
            status: "success",
            message: "Skema kolom produk berhasil diambil.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const addCustomFieldsController = async (req, res, next) => {
    try {
        const result = await productService.addCustomFields(req.params, req.body, req.user);
        return res.status(200).json({
            status: "success",
            message: "Struktur kolom produk berhasil diperbarui.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const updateCustomFieldsController = async (req, res, next) => {
    try {
        const result = await productService.updateCustomFields(req.params, req.body, req.user);
        return res.status(200).json({
            status: "success",
            message: "Struktur kolom produk berhasil diperbarui.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const getProductsController = async (req, res, next) => {
    try {
        const result = await productService.getProducts(req.params, req.query, req.user);
        return res.status(200).json({
            status: "success",
            message: "Daftar produk berhasil diambil.",
            data: result.data,
            meta: result.meta
        });
    } catch (error) {
        return next(error);
    }
};

const createProductController = async (req, res, next) => {
    try {
        const result = await productService.createProduct(req.params, req.body, req.user);
        return res.status(201).json({
            status: "success",
            message: "Produk berhasil ditambahkan.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const updateProductController = async (req, res, next) => {
    try {
        const result = await productService.updateProduct(req.params, req.body, req.user);
        return res.status(200).json({
            status: "success",
            message: "Produk berhasil diperbarui.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const deleteProductController = async (req, res, next) => {
    try {
        await productService.deleteProduct(req.params, req.user);
        return res.status(200).json(successResponse("Produk berhasil dihapus."));
    } catch (error) {
        return next(error);
    }
};

export {
    getProductSchemaController,
    addCustomFieldsController,
    updateCustomFieldsController,
    getProductsController,
    createProductController,
    updateProductController,
    deleteProductController
};
