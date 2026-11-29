import { Request, Response, NextFunction } from "express";
import { createAccount } from "./account.service.js";

export const createUser = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const { username, password, email } = _req.body;
        await createAccount({ username, password, email });
        const account = await createAccount({ username, password, email });

        return res.status(201).json({
            message: "Account created",
            data: account,
        });
    } catch (err) {
        next(err);
    }
}