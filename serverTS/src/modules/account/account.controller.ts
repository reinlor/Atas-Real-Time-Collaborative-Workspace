import { Request, Response, NextFunction } from "express";
import { createAccount, loginAccount, googleAccount } from "./account.service.js";
import { success } from "zod";

// controller for account creation
export const createUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { username, password, email } = req.body;
        const account = await createAccount({ username, password, email });

        return res.status(201).json({
            success: true,
            data: {
                message: "user created successfully",
                user: account
            }
        });
    } catch (err) {
        next(err);
    }
}

// controller for account login
export const loginUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email, password } = req.body;
        const { token, isProduction } = await loginAccount({ email, password });

        res.cookie('token', token, {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? 'none' : 'lax',
            partitioned: true,
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        return res.status(200).json({
            success: true,
            message: "user successfully login"
        })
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

        res.status(200).json({ message: 'Logged out successfully' });
    } catch (error) {
        next(error)
    }
}

// controler for google OAuth login
export const googleLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { code } = req.body;
        if (!code) return res.status(400).json({ message: "Google Auth Code is Missing" });

        const googleUser = await googleAccount(code);
        res.cookie('token', googleUser.token, {
            httpOnly: true,
            secure: googleUser.isProduction,
            sameSite: googleUser.isProduction ? 'none' : 'lax',
            partitioned: true,
            maxAge: 30 * 24 * 60 * 60 * 1000
        });

        return res.status(200).json({
            success: true,
            message: "user successfully login"
        })
    } catch (error) {
        next(error);
    }
}