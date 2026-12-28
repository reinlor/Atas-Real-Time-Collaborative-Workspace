import { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { logger, sanitizedError } from '@/shared/utils/index.js';
import { createErrorResponse, getErrorCode } from '@/shared/utils/apiResponse.js';
import type { ErrorCode } from '@/shared/types/apiResponse.js';

const errLog = logger.child({ module: "Error" });

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly code: ErrorCode;

  constructor(message: string, statusCode = 500, isOperational = true, code?: ErrorCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.code = code ?? getErrorCode(statusCode);
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this);
  }
}

export const errorHandler: ErrorRequestHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const code = err instanceof AppError ? err.code : getErrorCode(statusCode);
  const message =
    err instanceof AppError || process.env.NODE_ENV !== 'production'
      ? err.message
      : 'Internal Server Error';

  errLog.error({ err: sanitizedError(err) },
    `${req.method} ${req.path}`
  );

  const payload = createErrorResponse(statusCode, message, code);

  res.status(statusCode).json(payload);
};
