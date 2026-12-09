import { Types } from "mongoose";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../../config/env.js";
import nodemailer from "nodemailer";
import { ConfirmationUser } from "./account.types.js";
// TODO: Remove bcrypt after successful argon2 migration
import bcrypt from "bcrypt";
import argon2 from "argon2";
import { OAuth2Client } from "google-auth-library"
import type { Credentials, TokenPayload } from "google-auth-library";

// variables
const JWT_SECRET = env.JWT_SECRET;
const JWT_VERIFY = env.JWT_VERIFICATION_SECRET;
const JWT_FORGOT = env.JWT_FORGOT_PASS_SECRET;
const EMAIL_USER = env.EMAIL_USER;
const EMAIL_PASS = env.EMAIL_PASS;
export const isProduction = env.NODE_ENV === "production";
const googleClient = new OAuth2Client(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET
);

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

// verify token
export const verifyToken = (token: string, tokenType: 0 | 1 | 2 = 0): string => {
    // 0 = JWT_SECRET | 1 = JWT_VERIFY | 2 = JWT_FORGOT
    const jwtToken = [JWT_SECRET, JWT_VERIFY, JWT_FORGOT];

    const validUser = jwt.verify(token, jwtToken[tokenType]) as JwtPayload
    if (!validUser) throw new Error("Invalid Token")

    return validUser.id;
}

// validate password
// TODO: Remove bcrypt after successful argon2 migration
export const validatePassword = async (
    password: string,
    hashPassword: string,
): Promise<boolean> => {
    if (!password || !hashPassword) return false;
    return bcrypt.compare(password, hashPassword);
};

// verify password
export const verifyPassword = async (
    plainPassword: string,
    hashPassword: string,
): Promise<boolean> => {
    if (!plainPassword || !hashPassword) return false;
    return await argon2.verify(hashPassword, plainPassword);
};

// hash password
export const hashPassword = async (
    plainPassword: string
): Promise<string> => {
    return await argon2.hash(plainPassword, {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
    });
}

// get google OAuth token
export const getGoogleToken = async (
    code: string
): Promise<Credentials> => {
    const { tokens } = await googleClient.getToken({
        code,
        redirect_uri: "postmessage",
    });
    return tokens;
};

// verify google token
export const verifyGoogleToken = async (
    tokens: Credentials
): Promise<TokenPayload | undefined> => {
    if (!tokens.id_token) {
        throw new Error("Missing ID token");
    }

    const ticket = await googleClient.verifyIdToken({
        idToken: tokens.id_token,
        audience: env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload) {
        throw new Error("Invalid Google token payload");
    }

    return payload;
};