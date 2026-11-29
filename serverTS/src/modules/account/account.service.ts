import { Account } from "./account.model.js";
import { Types } from "mongoose";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import nodemailer from "nodemailer";
import { ConfirmationUser } from "./account.types.js";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../shared/utils/logger.js";

// variables
const JWT_SECRET = env.JWT_SECRET;
const JWT_VERIFY = env.JWT_VERIFICATION_SECRET;
const EMAIL_USER = env.EMAIL_USER;
const EMAIL_PASS = env.EMAIL_PASS;

// token services
export const generateToken = (id: Types.ObjectId | string): string => {
    return jwt.sign({ id }, JWT_SECRET, { expiresIn: '7d' });
}
export const generateConfirmationToken = (id: Types.ObjectId | string, secret = JWT_SECRET): string => {
    return jwt.sign({ id, type: "email_confirmation" }, secret, { expiresIn: '15m' });
}

// account emailing service
export const generateConfirmationLink = async (user: ConfirmationUser, isChangePass = false): Promise<void> => {
    const transporter = nodemailer.createTransport({
        service: 'gmail',
        pool: true,
        auth: {
            user: EMAIL_USER,
            pass: EMAIL_PASS
        }
    })

    const { _id, email, username } = user
    const verificationToken = isChangePass
        ? generateConfirmationToken(_id, process.env.JWT_FORGOT_PASS_SECRET)
        : generateConfirmationToken(_id, JWT_VERIFY)

    const finalUrl = isChangePass
        ? `${process.env.ORIGIN_URI}/forgot-pass?token=${verificationToken}`
        : `${process.env.ORIGIN_URI}/verify-email?token=${verificationToken}`;

    await transporter.sendMail({
        from: `"Atas-App" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: isChangePass ? "Password Change Request" : "Verify your email address",
        html: `
        <h3>${isChangePass ? "Password Reset Request" : `Welcome to Atas App, ${username}!`}</h3>
        <p>${isChangePass ? "Please click the link below to reset your password:" : "Please click the link below to confirm your email address:"}</p>
        <a href="${finalUrl}">${finalUrl}</a>
        <p>This link will expire in 15 minutes.</p>`,
    });
}

// account creation service
export const createAccount = async (input: {
    username: string;
    password: string;
    email: string;
}) => {
    const normalizedEmail = input.email.trim().toLowerCase();
    const normalizedUsername = input.username.trim();

    const existingAccount = await Account.findOne({ email: normalizedEmail });
    if (existingAccount) {
        throw new AppError("User already exists!", 409);
    }

    try {
        const newAccount = await Account.create({
            username: normalizedUsername,
            password: input.password,
            email: normalizedEmail,
        });

        generateConfirmationLink(newAccount).catch((err) =>
            logger.error({ err }, "Background email error (Sign Up)")
        );

        return {
            _id: newAccount._id,
            username: newAccount.username,
            email: newAccount.email,
        };
    } catch (err: unknown) {
        const mongoErr = err as {
            code?: number;
            keyPattern?: Record<string, unknown>;
        };

        if (mongoErr?.code === 11000) {
            if (mongoErr.keyPattern?.email) {
                throw new AppError("Email is already in use", 409);
            }
            if (mongoErr.keyPattern?.username) {
                throw new AppError("Username is already taken", 409);
            }
            throw new AppError("Account already exists", 409);
        }

        throw err;
    }
};

// account login service
export const loginAccount = async () => { }

// account verification service
export const verifyAccount = async () => { }

// account forgot/reset password service
export const resetPassword = async () => { }

// user search service
export const getUsers = async () => { }

// getch user service
export const getMe = async () => { }