import { Request, Response, NextFunction } from "express";
import * as service from "./account.service.js";
import { ApiResponse } from "@/shared/types/apiResponse.js";
import { GenericUser } from "./account.types.js"

// controller for account creation
export const createUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { username, password, email } = req.body;
        const account = await service.createAccount({ username, password, email });

        const payload: ApiResponse<GenericUser> = {
            success: true,
            message: "user created successfully",
            data: account
        }

        return res.status(201).json(payload);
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
            return res.status(200).json({
                success: true,
                emailSent: true
            })
        }

        res.cookie('token', token, {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? 'none' : 'lax',
            partitioned: true,
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        const payload: ApiResponse<GenericUser> = {
            success: true,
            data: user
        }

        return res.status(200).json(payload)
    } catch (error) {
        next(error)
    }
}

// controller for account logout
export const logoutUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.cookie('token', '', {
            httpOnly: true,
            expires: new Date(0)
        });

        res.status(200).json({ "success": true });
    } catch (error) {
        next(error)
    }
}

// controler for google OAuth login
export const googleLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { code } = req.body;
        if (!code) return res.status(400).json({ message: "Google Auth Code is Missing" });

        const googleUser = await service.googleAccount(code);
        res.cookie('token', googleUser.token, {
            httpOnly: true,
            secure: googleUser.isProduction,
            sameSite: googleUser.isProduction ? 'none' : 'lax',
            partitioned: true,
            maxAge: 30 * 24 * 60 * 60 * 1000
        });

        const payload: ApiResponse<GenericUser> = {
            success: true,
            data: googleUser.data
        }

        return res.status(200).json(payload)
    } catch (error) {
        next(error);
    }
}

// controller for account verification
export const verifyUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { token } = req.body;
        if (!token || typeof token !== "string") {
            return res.status(400).json({
                success: false,
                message: "Verification token is required",
            });
        }
        const user = await service.verifyAccount(token);

        const payload: ApiResponse<GenericUser> = {
            success: true,
            data: user.data
        }

        return res.status(200).json(payload);
    } catch (error) {
        next(error);
    }
}

export const forgotPassLink = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email } = req.body;
        await service.resetPasswordLink(email);

        return res.status(200).json({
            success: true,
        })
    } catch (error) {
        next(error)
    }
}

export const forgotPass = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { token, newPassword, confirmPassword } = req.body

        if (!token)
            return res.status(400).json({
                success: false,
                message: "missing token"
            });

        if (newPassword !== confirmPassword)
            return res.status(400).json({
                success: false,
                message: "password do not match!"
            });

        await service.resetPassword({ token, newPassword, confirmPassword })

        return res.status(200).json({
            success: true,
            message: "password successfully changed"
        })
    } catch (error) {
        next(error);
    }
}

export const getMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
        if (!req.user) {
            return res.status(404).json({
                success: false,
                message: "user not found"
            })
        }
        const id = req.user.id;

        const user = await service.findMe(id)

        const payload: ApiResponse<GenericUser> = {
            success: true,
            data: {
                _id: user._id,
                username: user.username,
                email: user.email
            }
        }

        return res.status(200).json(payload)
    } catch (error) {
        next(error)
    }
} 