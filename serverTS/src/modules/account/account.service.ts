import { Account } from "./account.model.js";
import { AppError } from "../../middleware/errorHandler.js";
import { logger } from "../../shared/utils/logger.js";
import {
    generateToken, generateConfirmationToken, generateConfirmationLink, validatePassword, isProduction,
    getGoogleToken, verifyToken
}
    from "./account.utils.js"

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
export const loginAccount = async (input: {
    email: string;
    password: string;
}) => {
    const account = await Account.findOne({ email: input.email });
    if (!account) {
        throw new AppError("Invalid email or password", 401)
    }
    const validPass = await validatePassword(input.password, account.password);
    if (!validPass) {
        throw new AppError("Invalid email or password", 401)
    };

    const emailPayload = {
        _id: account._id,
        username: account.username,
        email: account.email
    }
    if (!account.isVerified) {
        generateConfirmationLink(emailPayload).catch((err) =>
            logger.error({ err }, "Background email error (Log In)")
        );
    }

    const token = generateToken(account._id)

    return {
        token,
        isProduction
    }
}

// account google login service
export const googleAccount = async (code: string) => {
    const tokens = await getGoogleToken(code);
    const payload = await verifyToken(tokens);

    if (!payload || !payload.email) {
        throw new Error("Google account email not found");
    }

    const { email, name, sub } = payload;
    let myGoogleAcc = await Account.findOne({ email });
    if (!myGoogleAcc) {
        const randomPassword = Math.random().toString(36).slice(-8) + sub;

        myGoogleAcc = await Account.create({
            username: name,
            email: email,
            password: randomPassword,
            isVerified: true
        });
    }
    const token = generateToken(myGoogleAcc._id);

    return {
        token,
        isProduction,
        data: {
            _id: myGoogleAcc._id,
            username: myGoogleAcc.username,
            email: myGoogleAcc.email
        }
    }
}

// account verification service
export const verifyAccount = async () => { }

// account forgot/reset password service
export const resetPassword = async () => { }

// user search service
export const getUsers = async () => { }

// getch user service
export const getMe = async () => { }