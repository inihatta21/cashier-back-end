import { ResponseError } from "../error/error.js";

const authorizeRoles = (allowedRoles, message = "Anda tidak memiliki izin untuk mengakses endpoint ini.") => {
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    return (req, res, next) => {
        const role = req.user?.role;
        if (!role) {
            return next(new ResponseError(
                401,
                "Unauthorization. Akses ditolak atau sesi login tidak valid.",
                "UNAUTHORIZED"
            ));
        }
        if (!roles.includes(role)) {
            return next(new ResponseError(403, message, "FORBIDDEN_ACCESS"));
        }
        return next();
    };
};

export { authorizeRoles };
