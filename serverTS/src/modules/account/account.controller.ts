import { Request, Response, NextFunction } from "express";
import * as service from "./account.service.js";
import {
    createErrorResponse,
    createSuccessResponse,
} from "@/shared/utils/apiResponse.js";
import { GenericUser } from "./account.types.js";
import { clearAuthCookie, GOOGLE_AUTH_COOKIE_MAX_AGE, setAuthCookie } from "@/shared/utils/cookie.js";

// controller for account creation
export const createUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { username, password, email } = req.body;
        const account = await service.createAccount({ username, password, email });

        return res.status(201).json(createSuccessResponse<GenericUser>(account));
    } catch (err) {
        next(err);
    }
}

// controller for account login
export const loginUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email, password } = req.body;
        const { token, isProduction, user, isVerified } = await service.loginAccount({ email, password });

        if (!isVerified || !user) {
            return res.status(200).json(createSuccessResponse({ emailSent: true }));
        }

        setAuthCookie(res, token);

        return res.status(200).json(createSuccessResponse<GenericUser>(user));
    } catch (error) {
        next(error)
    }
}

// controller for account logout
export const logoutUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        clearAuthCookie(res);

        return res.status(200).json(createSuccessResponse({ message: "Logged out successfully" }));
    } catch (error) {
        next(error)
    }
}

// controler for google OAuth login
export const googleLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { code } = req.body;

        const googleUser = await service.googleAccount(code);
        setAuthCookie(res, googleUser.token, GOOGLE_AUTH_COOKIE_MAX_AGE);

        return res.status(200).json(createSuccessResponse<GenericUser>(googleUser.data));
    } catch (error) {
        next(error);
    }
}

// controller for account verification
export const verifyUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { token } = req.body;
        const user = await service.verifyAccount(token);

        return res.status(200).json(createSuccessResponse<GenericUser>(user.data));
    } catch (error) {
        next(error);
    }
}

export const forgotPassLink = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email } = req.body;
        await service.resetPasswordLink(email);

        return res.status(200).json(createSuccessResponse({ message: "Password reset link sent" }));
    } catch (error) {
        next(error)
    }
}

export const forgotPass = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { token, newPassword, confirmPassword } = req.body
        await service.resetPassword({ token, newPassword, confirmPassword })

        return res.status(200).json(createSuccessResponse({ message: "password successfully changed" }));
    } catch (error) {
        next(error);
    }
}

export const getMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
        if (!req.user) {
            return res.status(404).json(createErrorResponse(404, "user not found"));
        }
        const id = req.user.id;

        const user = await service.findMe(id)

        return res.status(200).json(createSuccessResponse<GenericUser>({
            _id: user._id,
            username: user.username,
            email: user.email
        }));
    } catch (error) {
        next(error)
    }
} 

export const searchUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
        if (query.length < 2 || query.length > 100) {
            return res.status(400).json(createErrorResponse(400, "Search query must be between 2 and 100 characters"));
        }
        if (!req.user?.id) {
            return res.status(401).json(createErrorResponse(401, "Authentication required"));
        }
        const users = await service.searchUsers(query, req.user.id);
        return res.status(200).json(createSuccessResponse({ users }));
    } catch (error) {
        next(error);
    }
};
