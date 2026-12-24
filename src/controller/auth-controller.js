import authService from "../service/auth-service.js";
import { getCookieValue } from "../helper/cookie-helper.js";

const registerOwnerController = async (req, res, next) => {
    try {
        const result = await authService.registerOwner(req.body);
        return res.status(201).json({
            status: "success",
            message: "Registrasi owner berhasil.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const loginController = async (req, res, next) => {
    try {
        const result = await authService.login(req.body);
        res.cookie("refresh_token", result.refreshToken, {
            httpOnly: true,
            signed: Boolean(req.secret),
            sameSite: "lax",
            path: "/"
        });

        return res.status(200).json({
            status: "success",
            message: "Login berhasil.",
            data: result.data
        });
    } catch (error) {
        return next(error);
    }
};

const refreshTokenController = async (req, res, next) => {
    try {
        const refreshToken =
            req.signedCookies?.refresh_token ??
            req.cookies?.refresh_token ??
            getCookieValue(req.headers.cookie, "refresh_token");

        const result = await authService.refreshAccessToken(refreshToken);

        return res.status(200).json({
            status: "success",
            message: "Access token berhasil diperbarui.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

export { registerOwnerController, loginController, refreshTokenController };
