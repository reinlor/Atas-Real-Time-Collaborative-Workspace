import { Account } from "./account.model.js";
import { AppError } from "@/middleware/errorHandler.js";
import { logger } from "@/shared/utils/logger.js";
import * as util from "./account.utils.js"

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

        util.generateConfirmationLink(newAccount).catch((err) =>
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
    const normalizedEmail = input.email.trim().toLowerCase();
    const account = await Account.findOne({ email: normalizedEmail });
    if (!account) {
        throw new AppError("Invalid email or password", 401)
    }
    const validPass = await util.verifyPassword(input.password, account.password);
    if (!validPass) {
        throw new AppError("Invalid email or password", 401)
    };

    const emailPayload = {
        _id: account._id,
        username: account.username,
        email: account.email
    }
    if (!account.isVerified) {
        util.generateConfirmationLink(emailPayload).catch((err) =>
            logger.error({ err }, "Background email error (Log In)")
        );

        return {
            isVerified: false
        }
    }

    const token = util.generateToken(account._id)

    return {
        token,
        isProduction: util.isProduction,
        user: emailPayload,
        isVerified: true
    }
}

// account google login service
export const googleAccount = async (code: string) => {
    if (!code) throw new AppError('Google Auth Code is Missing', 404)

    const tokens = await util.getGoogleToken(code);
    const payload = await util.verifyGoogleToken(tokens);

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
    const token = util.generateToken(myGoogleAcc._id);

    return {
        token,
        isProduction: util.isProduction,
        data: {
            _id: myGoogleAcc._id,
            username: myGoogleAcc.username,
            email: myGoogleAcc.email
        }
    }
}

// account verification service
export const verifyAccount = async (token: string) => {
    if (!token || typeof token !== "string") {
        throw new AppError("Verification token is required", 400);
    }

    const userId = util.verifyToken(token, 1);
    const user = await Account.findById(userId).select("isVerified");

    if (!user) throw new AppError("Invalid user credentials!", 401);
    if (user.isVerified) throw new AppError("User already verified!", 400);

    user.isVerified = true;
    await user.save();

    return {
        data: {
            _id: user._id,
            username: user.username,
            email: user.email
        },
        isVerified: user.isVerified,
    };
};

// sending account forgot/reset gmail link service
export const resetPasswordLink = async (email: string): Promise<void> => {
    const user = await Account.findOne({ email })
    if (!user) return

    await util.generateConfirmationLink(user, true);
}

// account reset service
export const resetPassword = async (input: {
    token: string;
    newPassword: string;
    confirmPassword: string;
}): Promise<void> => {
    const matchingPassword = input.newPassword === input.confirmPassword;

    if(!input.token){
        throw new AppError("Missing token", 400)
    }

    if (matchingPassword) {
        throw new AppError("password do not match!", 400)
    }

    const userId = util.verifyToken(input.token, 2);

    if (input.newPassword !== input.confirmPassword)
        throw new AppError("Password does not match", 400);

    const user = await Account.findById(userId)
    if (!user)
        throw new AppError("Invalid user", 401)

    user.password = input.confirmPassword;
    await user.save()
}

// Search accounts by a literal username or email substring.
export const searchUsers = async (query: string, currentUserId: string) => {
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return Account.find({
        _id: { $ne: currentUserId },
        $or: [
            { username: { $regex: escapedQuery, $options: "i" } },
            { email: { $regex: escapedQuery, $options: "i" } },
        ],
    })
        .select("_id username email")
        .limit(10)
        .lean();
}

// getch user service
export const findMe = async (id: string) => {
    if (!id) throw new AppError('user not found!', 404);
    const user = await Account.findById(id).select('_id username email').lean();

    if (!user) throw new AppError('user not found!', 404);
    return user
}
