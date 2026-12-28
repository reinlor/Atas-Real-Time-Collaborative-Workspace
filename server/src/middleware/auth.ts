import jwt, { VerifyErrors, JwtPayload } from "jsonwebtoken";
import { env } from "@/config/env.js";
import { Request, Response, NextFunction } from "express";
import { createErrorResponse } from "@/shared/utils/apiResponse.js";

const JWT_SECRET = env.JWT_SECRET;

const authentication = (req: Request, res: Response, next: NextFunction) => {
    const token = req.cookies?.token;
    if (!token) {
        return res.status(401).json(createErrorResponse(401, "Token not found"));
    }

    jwt.verify(
        token,
        JWT_SECRET,
        (err: VerifyErrors | null, user: string | JwtPayload | undefined) => {
            if (err) {
                if (err.name === "TokenExpiredError") {
                    return res.status(403).json(createErrorResponse(403, "Token is Expired"));
                }
                return res.status(403).json(createErrorResponse(403, "Invalid Token"));
            }

            req.user = user as UserPayload;
            next();
        }
    );
};

export default authentication;