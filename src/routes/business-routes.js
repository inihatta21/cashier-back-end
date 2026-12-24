import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { registerBusinessController } from "../controller/business-controller.js";
import { updateCurrentBusinessController } from "../controller/profile-controller.js";
import {
    getProductSchemaController,
    addCustomFieldsController,
    updateCustomFieldsController,
    getProductsController,
    createProductController,
    updateProductController,
    deleteProductController
} from "../controller/product-controller.js";

const businessRouter = express.Router();

businessRouter.post("/register", authMiddleware, registerBusinessController);
businessRouter.patch("/current", authMiddleware, updateCurrentBusinessController);
businessRouter.get("/:business_id/products/schema", authMiddleware, getProductSchemaController);
businessRouter.post("/:business_id/products/schema", authMiddleware, addCustomFieldsController);
businessRouter.put("/:business_id/products/schema", authMiddleware, updateCustomFieldsController);
businessRouter.get("/:business_id/products", authMiddleware, getProductsController);
businessRouter.post("/:business_id/products", authMiddleware, createProductController);
businessRouter.put("/:business_id/products/:product_id", authMiddleware, updateProductController);
businessRouter.delete("/:business_id/products/:product_id", authMiddleware, deleteProductController);

export { businessRouter };
