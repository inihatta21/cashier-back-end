import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomInt } from "node:crypto";
import { db } from "../application/database.js";
import { ResponseError } from "../error/error.js";
import { validate } from "../validation/validation.js";
import {
    registerOwnerSchema,
    registerOwnerResponseSchema,
    loginSchema,
    loginResponseSchema,
    refreshTokenResponseSchema
} from "../validation/auth-validation.js";

const registerOwner = async (request) => {
    if (request?.full_name !== null && typeof request?.full_name === "object") {
        throw new ResponseError(400, "Data yang dimasukkan tidak valid", "INVALID_INPUT");
    }
    const payload = validate(
        registerOwnerSchema,
        request,
        "Periksa kembali data pendaftaran Anda."
    );

    const existingOwner = await db.orm.public.UserOwner
        .where({ email: payload.email })
        .first();

    if (existingOwner) {
        throw new ResponseError(
            409,
            "Email sudah terdaftar. Silakan login.",
            "EMAIL_ALREADY_EXISTS"
        );
    }

    const hashedPassword = await bcrypt.hash(payload.password, 10);
    const employeeCode = String(randomInt(10000000, 100000000));

    const owner = await db.orm.public.UserOwner.create({
        employeeCode,
        fullName: payload.full_name,
        email: payload.email,
        phoneNumber: payload.phone_number,
        password: hashedPassword
    });

    const responseData = {
        user_id: owner.id,
        full_name: owner.fullName,
        email: owner.email,
        role: "OWNER"
    };

    return validate(
        registerOwnerResponseSchema,
        responseData,
        "Data response registrasi tidak valid."
    );
};

const login = async (request) => {
    const payload = validate(
        loginSchema,
        request,
        "Periksa kembali data login Anda."
    );

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        throw new ResponseError(
            500,
            "Konfigurasi server tidak lengkap.",
            "INTERNAL_SERVER_ERROR"
        );
    }

    if (payload.role === "OWNER") {
        const owner = await db.orm.public.UserOwner
            .where({ email: payload.email })
            .first();

        if (!owner) {
            const employeeByCode = await db.orm.public.UserEmployee
                .where({ idEmployees: payload.email })
                .first();
            const employee = employeeByCode ?? await db.orm.public.UserEmployee
                .where({ phoneNumber: payload.email })
                .first();

            if (employee) {
                throw new ResponseError(
                    403,
                    "Akun ini terdaftar sebagai Karyawan. Silakan login melalui menu Karyawan.",
                    "ROLE_MISMATCH"
                );
            }

            throw new ResponseError(
                401,
                "Email atau password yang Anda masukkan salah.",
                "INVALID_CREDENTIALS"
            );
        }

        const isPasswordValid = await bcrypt.compare(payload.password, owner.password);
        if (!isPasswordValid) {
            throw new ResponseError(
                401,
                "Email atau password yang Anda masukkan salah.",
                "INVALID_CREDENTIALS"
            );
        }

        const business = await db.orm.public.Business
            .where({ ownerId: owner.id })
            .first();

        const accessToken = jwt.sign(
            {
                role: payload.role,
                user_id: owner.id,
                businesses_id: business?.id ?? null
            },
            jwtSecret,
            { expiresIn: "15m" }
        );

        const refreshToken = jwt.sign(
            {
                role: payload.role,
                user_id: owner.id,
                businesses_id: business?.id ?? null
            },
            jwtSecret,
            { expiresIn: "7d" }
        );

        const responseData = {
            access_token: accessToken,
            user: {
                id: owner.id,
                employee_code: owner.employeeCode,
                full_name: owner.fullName,
                avatar_url: owner.avatarUrl ?? null,
                business: business
                    ? {
                        id: business.id,
                        name: business.businessName,
                        category: business.category
                    }
                    : {}
            }
        };

        const validated = validate(
            loginResponseSchema,
            responseData,
            "Data response login tidak valid."
        );

        return {
            data: validated,
            refreshToken,
            role: "owner"
        };
    }

    const employeeByCode = await db.orm.public.UserEmployee
        .where({ idEmployees: payload.email })
        .first();
    const employee = employeeByCode ?? await db.orm.public.UserEmployee
        .where({ phoneNumber: payload.email })
        .first();

    if (!employee) {
        const ownerWithEmail = await db.orm.public.UserOwner
            .where({ email: payload.email.toLowerCase() })
            .first();

        if (ownerWithEmail) {
            throw new ResponseError(
                403,
                "Akun ini terdaftar sebagai Owner. Silakan login melalui menu Owner.",
                "ROLE_MISMATCH"
            );
        }

        throw new ResponseError(
            401,
            "Email atau password yang Anda masukkan salah.",
            "INVALID_CREDENTIALS"
        );
    }

    const isPasswordValid = await bcrypt.compare(payload.password, employee.password);
    if (!isPasswordValid) {
        throw new ResponseError(
            401,
            "Email atau password yang Anda masukkan salah.",
            "INVALID_CREDENTIALS"
        );
    }

    if (!employee.businessId) {
        throw new ResponseError(
            400,
            "Bisnis belum terdaftar. Silakan daftarkan bisnis terlebih dahulu.",
            "BUSINESS_NOT_REGISTERED"
        );
    }

    const business = await db.orm.public.Business
        .where({ id: employee.businessId })
        .first();

    const accessToken = jwt.sign(
        {
            role: payload.role,
            user_id: employee.id,
            businesses_id: employee.businessId
        },
        jwtSecret,
        { expiresIn: "15m" }
    );

    const refreshToken = jwt.sign(
        {
            role: payload.role,
            user_id: employee.id,
            businesses_id: employee.businessId
        },
        jwtSecret,
        { expiresIn: "7d" }
    );

    const responseData = {
        access_token: accessToken,
        user: {
            id: employee.id,
            employee_code: employee.idEmployees,
            full_name: employee.fullName,
            avatar_url: employee.avatarUrl ?? null,
            business: business
                ? {
                    id: business.id,
                    name: business.businessName,
                    category: business.category
                }
                : {}
        }
    };

    const validated = validate(
        loginResponseSchema,
        responseData,
        "Data response login tidak valid."
    );

    return {
        data: validated,
        refreshToken,
        role: "karyawan"
    };
};

const refreshAccessToken = async (refreshToken) => {
    if (!refreshToken) {
        throw new ResponseError(
            401,
            "Unauthorization: refresh_token tidak valid atau sudah berakhir.",
            "UNAUTHORIZED"
        );
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        throw new ResponseError(
            500,
            "Konfigurasi server tidak lengkap.",
            "INTERNAL_SERVER_ERROR"
        );
    }

    let decoded;
    try {
        decoded = jwt.verify(refreshToken, jwtSecret);
    } catch {
        throw new ResponseError(
            401,
            "Unauthorization: refresh_token tidak valid atau sudah berakhir.",
            "UNAUTHORIZED"
        );
    }

    if (!decoded.user_id || !decoded.role) {
        throw new ResponseError(
            401,
            "Unauthorization: refresh_token tidak valid atau sudah berakhir.",
            "UNAUTHORIZED"
        );
    }

    const account = decoded.role === "OWNER"
        ? await db.orm.public.UserOwner.where({ id: decoded.user_id }).first()
        : decoded.role === "KARYAWAN" && decoded.businesses_id
            ? await db.orm.public.UserEmployee.where({ id: decoded.user_id, businessId: decoded.businesses_id }).first()
            : null;
    if (!account) {
        throw new ResponseError(401, "Unauthorization: refresh_token tidak valid atau sudah berakhir.", "UNAUTHORIZED");
    }

    const accessToken = jwt.sign(
        {
            role: decoded.role,
            user_id: decoded.user_id,
            businesses_id: decoded.businesses_id ?? null
        },
        jwtSecret,
        { expiresIn: "15m" }
    );

    return validate(
        refreshTokenResponseSchema,
        { access_token: accessToken },
        "Data response refresh token tidak valid."
    );
};

export default { registerOwner, login, refreshAccessToken };
