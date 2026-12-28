import { successResponse } from "../validation/success-response.js";
import profileService from "../service/profile-service.js";
import passwordService from "../service/password-service.js";

const updateProfileController = async (req, res, next) => {
    try {
        const result = await profileService.updateProfile(req.body, req.user);
        return res.status(200).json({ status: "success", message: "Profil berhasil diperbarui.", data: result });
    } catch (error) {
        return next(error);
    }
};

const updateCurrentBusinessController = async (req, res, next) => {
    try {
        const result = await profileService.updateCurrentBusiness(req.body, req.user);
        return res.status(200).json({ status: "success", message: "Bisnis berhasil diperbarui.", data: result });
    } catch (error) {
        return next(error);
    }
};

const updatePasswordController = async (req, res, next) => {
    try {
        const result = await passwordService.updatePassword(req.body, req.user);
        return res.status(200).json(successResponse(result.message));
    } catch (error) {
        return next(error);
    }
};

export { updateProfileController, updateCurrentBusinessController, updatePasswordController };
