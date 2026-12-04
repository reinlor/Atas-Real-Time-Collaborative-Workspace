export interface SanitizedError {
    name?: string;
    message: string;
    stack?: string;
    code?: string;
    syscall?: string;
    errors?: SanitizedError[];
}

export interface ErrorLike {
    name?: unknown;
    message: string;
    stack?: unknown;
    code?: unknown;
    syscall?: unknown;
    errors?: unknown;
}