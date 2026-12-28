import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import {
    registerBusinessSchema,
    registerBusinessResponseSchema
} from "../validation/business-validation.js";

const registerBusiness = async (request, user) => {
    const ownerId = user?.user_id;
    if (!ownerId) {
        throw new ResponseError(
            401,
            "Unauthorization. Akses ditolak atau sesi login tidak valid.",
            "UNAUTHORIZED"
        );
    }

    const payload = validate(
        registerBusinessSchema,
        request,
        "Lengkapi detail bisnis dan pilih jenis usaha."
    );

    if (payload.owner_id && payload.owner_id !== ownerId) {
        throw new ResponseError(403, "Identitas owner tidak sesuai sesi.", "FORBIDDEN_ACCESS");
    }

    const existingBusiness = await db.orm.public.Business
        .where({ ownerId })
        .first();

    if (existingBusiness) {
        throw new ResponseError(
            409,
            "Akun ini sudah memiliki profil bisnis terdaftar.",
            "BUSINESS_ALREADY_EXISTS"
        );
    }

    const business = await db.orm.public.Business.create({
        ownerId,
        businessName: payload.business_name,
        location: payload.location,
        category: payload.category
    });

    const responseData = {
        business_id: business.id,
        business_name: business.businessName,
        location: business.location,
        category: business.category
    };

    return validate(
        registerBusinessResponseSchema,
        responseData,
        "Data response registrasi bisnis tidak valid."
    );
};

export default { registerBusiness };
