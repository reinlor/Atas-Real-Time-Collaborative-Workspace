import { Types } from "mongoose";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import nodemailer from "nodemailer";
import { ConfirmationUser } from "./account.types.js";
import bcrypt from "bcrypt";
import { Account } from "./account.model.js";

// variables
const JWT_SECRET = env.JWT_SECRET;
const JWT_VERIFY = env.JWT_VERIFICATION_SECRET;
const JWT_FORGOT = env.JWT_FORGOT_PASS_SECRET;
const EMAIL_USER = env.EMAIL_USER;
const EMAIL_PASS = env.EMAIL_PASS;
export const isProduction = env.NODE_ENV === "production";

// token generation
export const generateToken = (id: Types.ObjectId | string): string => {
    return jwt.sign({ id }, JWT_SECRET, { expiresIn: '7d' });
}
export const generateConfirmationToken = (id: Types.ObjectId | string, secret = JWT_SECRET): string => {
    return jwt.sign({ id, type: "email_confirmation" }, secret, { expiresIn: '15m' });
}

// account emailing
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
        ? generateConfirmationToken(_id, JWT_FORGOT)
        : generateConfirmationToken(_id, JWT_VERIFY)

    const finalUrl = isChangePass
        ? `${env.ORIGIN_URI}/forgot-pass?token=${verificationToken}`
        : `${env.ORIGIN_URI}/verify-email?token=${verificationToken}`;

    await transporter.sendMail({
        from: `"Atas-App" <${env.EMAIL_USER}>`,
        to: email,
        subject: isChangePass ? "Password Change Request" : "Verify your email address",
        html: `
        <h3>${isChangePass ? "Password Reset Request" : `Welcome to Atas App, ${username}!`}</h3>
        <p>${isChangePass ? "Please click the link below to reset your password:" : "Please click the link below to confirm your email address:"}</p>
        <a href="${finalUrl}">${finalUrl}</a>
        <p>This link will expire in 15 minutes.</p>`,
    });
}

export const validatePassword = async (
    password: string,
    hashPassword: string,
): Promise<boolean> => {
    if (!password || !hashPassword) return false;
    return bcrypt.compare(password, hashPassword);
};