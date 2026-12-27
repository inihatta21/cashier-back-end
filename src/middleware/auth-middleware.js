import jwt from "jsonwebtoken";
import { ResponseError } from "../error/error.js";
import { parseCookies } from "../helper/cookie-helper.js";

const authMiddleware = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            throw new ResponseError(
                401,
                "Sesi login Anda telah berakhir. Silakan login kembali.",
                "UNAUTHENTICATED"
            );
        }

        const cookies = parseCookies(req.headers.cookie);
        if (!cookies.refresh_token) {
            throw new ResponseError(
                401,
                "Sesi login Anda telah berakhir. Silakan login kembali.",
                "UNAUTHENTICATED"
            );
        }

        const token = authHeader.slice(7).trim();
        const jwtSecret = process.env.JWT_SECRET;
        if (!token || !jwtSecret) {
            throw new ResponseError(
                401,
                "Sesi login Anda telah berakhir. Silakan login kembali.",
                "UNAUTHENTICATED"
            );
        }

        const decoded = jwt.verify(token, jwtSecret);
        if (!decoded || typeof decoded !== "object" || !String(decoded.user_id ?? "").trim()) {
            throw new ResponseError(
                401,
                "Sesi login Anda telah berakhir. Silakan login kembali.",
                "UNAUTHENTICATED"
            );
        }

        if (cookies.role && cookies.role.toLowerCase() !== String(decoded.role ?? "").toLowerCase()) {
            throw new ResponseError(
                401,
                "Sesi login Anda telah berakhir. Silakan login kembali.",
                "UNAUTHENTICATED"
            );
        }

        if (cookies.user_id && cookies.user_id !== String(decoded.user_id)) {
            throw new ResponseError(
                401,
                "Sesi login Anda telah berakhir. Silakan login kembali.",
                "UNAUTHENTICATED"
            );
        }

        req.user = decoded;
        return next();
    } catch (error) {
        if (error instanceof ResponseError) {
            return next(error);
        }
        return next(
            new ResponseError(
                401,
                "Sesi login Anda telah berakhir. Silakan login kembali.",
                "UNAUTHENTICATED"
            )
        );
    }
};

export { authMiddleware };
