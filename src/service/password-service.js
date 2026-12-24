import bcrypt from "bcrypt";
import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import { updatePasswordBodySchema, updatePasswordResponseSchema } from "../validation/profile-validation.js";

const updatePassword = async (body, user) => {
    const userId = user?.user_id;
    const role = user?.role;
    if (!userId || !role) {
        throw new ResponseError(401, "Unauthorization. Akses ditolak atau sesi login tidak valid.", "UNAUTHORIZED");
    }
    const payload = validate(
        updatePasswordBodySchema,
        body,
        "Password baru minimal terdiri dari 8 karakter."
    );

    let accountCollection;
    let where;
    if (role === "OWNER") {
        accountCollection = db.orm.public.UserOwner;
        where = { id: userId };
    } else if (role === "KARYAWAN" && user.businesses_id) {
        accountCollection = db.orm.public.UserEmployee;
        where = { id: userId, businessId: user.businesses_id };
    } else {
        throw new ResponseError(403, "Anda tidak memiliki izin untuk mengubah password akun ini.", "FORBIDDEN_ACCESS");
    }

    const account = await accountCollection.where(where).first();
    if (!account) {
        throw new ResponseError(404, "Data akun tidak ditemukan.", "ACCOUNT_NOT_FOUND");
    }
    const currentPasswordMatches = await bcrypt.compare(payload.current_password, account.password);
    if (!currentPasswordMatches) {
        throw new ResponseError(400, "Password saat ini yang Anda masukkan tidak sesuai.", "WRONG_CURRENT_PASSWORD");
    }

    const newPasswordHash = await bcrypt.hash(payload.new_password, 10);
    await accountCollection.where(where).update({ password: newPasswordHash });
    return validate(updatePasswordResponseSchema, { message: "Password berhasil diubah." }, "Data response ubah password tidak valid.");
};

export default { updatePassword };
