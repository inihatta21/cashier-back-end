import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { authorizeRoles } from "../middleware/role-middleware.js";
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

businessRouter.post("/register", authMiddleware, authorizeRoles("OWNER"), registerBusinessController);
businessRouter.patch("/current", authMiddleware, authorizeRoles("OWNER"), updateCurrentBusinessController);
businessRouter.get("/:business_id/products/schema", authMiddleware, authorizeRoles(["OWNER", "KARYAWAN"]), getProductSchemaController);
businessRouter.post("/:business_id/products/schema", authMiddleware, authorizeRoles("OWNER"), addCustomFieldsController);
businessRouter.put("/:business_id/products/schema", authMiddleware, authorizeRoles("OWNER"), updateCustomFieldsController);
businessRouter.get("/:business_id/products", authMiddleware, authorizeRoles(["OWNER", "KARYAWAN"]), getProductsController);
businessRouter.post("/:business_id/products", authMiddleware, authorizeRoles(["OWNER", "KARYAWAN"]), createProductController);
businessRouter.put("/:business_id/products/:product_id", authMiddleware, authorizeRoles(["OWNER", "KARYAWAN"]), updateProductController);
businessRouter.delete("/:business_id/products/:product_id", authMiddleware, authorizeRoles("OWNER"), deleteProductController);

export { businessRouter };
