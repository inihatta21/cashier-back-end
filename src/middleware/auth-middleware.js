import jwt from "jsonwebtoken";
import { ResponseError } from "../error/error.js";
import { parseCookies } from "../helper/cookie-helper.js";

const authMiddleware = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            throw new ResponseError(
                401,
                "Unauthorization. Akses ditolak atau sesi login tidak valid.",
                "UNAUTHORIZED"
            );
        }

        const cookies = parseCookies(req.headers.cookie);
        if (!cookies.refresh_token) {
            throw new ResponseError(
                401,
                "Unauthorization. Akses ditolak atau sesi login tidak valid.",
                "UNAUTHORIZED"
            );
        }

        const token = authHeader.slice(7).trim();
        const jwtSecret = process.env.JWT_SECRET;
        if (!token || !jwtSecret) {
            throw new ResponseError(
                401,
                "Unauthorization. Akses ditolak atau sesi login tidak valid.",
                "UNAUTHORIZED"
            );
        }

        const decoded = jwt.verify(token, jwtSecret);
        req.user = decoded;
        return next();
    } catch (error) {
        if (error instanceof ResponseError) {
            return next(error);
        }
        return next(
            new ResponseError(
                401,
                "Unauthorization. Akses ditolak atau sesi login tidak valid.",
                "UNAUTHORIZED"
            )
        );
    }
};

export { authMiddleware };
