import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import {
    updateProfileBodySchema,
    updateProfileResponseSchema,
    updateCurrentBusinessBodySchema,
    updateCurrentBusinessResponseSchema
} from "../validation/profile-validation.js";

const updateProfile = async (body, user) => {
    const userId = user?.user_id;
    if (!userId || user?.role !== "OWNER") {
        if (!userId) throw new ResponseError(401, "Unauthorization. Akses ditolak atau sesi login tidak valid.", "UNAUTHORIZED");
        throw new ResponseError(403, "Anda tidak memiliki izin untuk memperbarui profil akun ini.", "FORBIDDEN_ACCESS");
    }
    const payload = validate(updateProfileBodySchema, body, "Data profil yang dimasukkan tidak valid.");
    const owners = db.orm.public.UserOwner;
    const current = await owners.where({ id: userId }).first();
    if (!current) {
        throw new ResponseError(404, "Data profil tidak ditemukan.", "PROFILE_NOT_FOUND");
    }
    const existingEmail = await owners.where({ email: payload.email }).first();
    if (existingEmail && existingEmail.id !== userId) {
        throw new ResponseError(409, "Email tersebut sudah digunakan oleh pengguna lain.", "EMAIL_ALREADY_EXISTS");
    }
    const updated = await owners.where({ id: userId }).update({
        fullName: payload.full_name,
        email: payload.email,
        phoneNumber: payload.phone_number
    });
    return validate(updateProfileResponseSchema, {
        id: updated?.id ?? userId,
        full_name: updated?.fullName ?? payload.full_name,
        email: updated?.email ?? payload.email,
        phone_number: updated?.phoneNumber ?? payload.phone_number
    }, "Data response profil tidak valid.");
};

const updateCurrentBusiness = async (body, user) => {
    const ownerId = user?.user_id;
    const businessId = user?.businesses_id;
    if (!ownerId || !businessId || !user?.role) {
        throw new ResponseError(401, "Unauthorization. Akses ditolak atau sesi login tidak valid.", "UNAUTHORIZED");
    }
    if (user.role !== "OWNER") {
        throw new ResponseError(403, "Hanya Owner yang dapat memperbarui data bisnis.", "FORBIDDEN_ACCESS");
    }
    const payload = validate(updateCurrentBusinessBodySchema, body, "Data bisnis yang dimasukkan tidak valid.");
    const businesses = db.orm.public.Business;
    const where = { id: businessId, ownerId };
    const current = await businesses.where(where).first();
    if (!current) {
        throw new ResponseError(404, "Data bisnis tidak ditemukan.", "BUSINESS_NOT_FOUND");
    }
    const updated = await businesses.where(where).update({
        businessName: payload.business_name,
        location: payload.location
    });
    return validate(updateCurrentBusinessResponseSchema, {
        business_id: updated?.id ?? businessId,
        business_name: updated?.businessName ?? payload.business_name,
        location: updated?.location ?? payload.location
    }, "Data response bisnis tidak valid.");
};

export default { updateProfile, updateCurrentBusiness };
