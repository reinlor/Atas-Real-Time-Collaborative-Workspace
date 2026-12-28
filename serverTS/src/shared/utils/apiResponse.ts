import {
    STATUS_TO_ERROR_CODE,
    type ApiErrorResponse,
    type ApiSuccessResponse,
    type ErrorCode,
} from "../types/apiResponse.js";

export function getErrorCode(statusCode: number): ErrorCode {
    return STATUS_TO_ERROR_CODE[statusCode] ?? "INTERNAL_ERROR";
}

export function createSuccessResponse<T>(data: T): ApiSuccessResponse<T> {
    return {
        success: true,
        data,
    };
}

export function createErrorResponse(
    statusCode: number,
    message: string,
    code?: ErrorCode,
): ApiErrorResponse {
    return {
        success: false,
        error: {
            code: code ?? getErrorCode(statusCode),
            message,
        },
    };
}
