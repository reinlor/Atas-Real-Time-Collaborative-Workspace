export interface SanitizedError {
    name?: string;
    message: string;
    stack?: string;
    code?: string;
    syscall?: string;
    errors?: SanitizedError[];
}

interface ErrorLike {
    name?: unknown;
    message: string;
    stack?: unknown;
    code?: unknown;
    syscall?: unknown;
    errors?: unknown;
}

const SECRET_QUERY_PARAMS = "(?:token|key|apikey|api_key|secret|password|auth)";

function scrubText(input?: string): string | undefined {
    if (!input) return input;

    return input
        .replace(/(mongodb(?:\+srv)?|redis[s]?):\/\/[^\s]+/gi, "$1://[REDACTED]")
        .replace(/(https?):\/\/([^:@\s]+):([^@\s]+)@/gi, "$1://[REDACTED]:[REDACTED]@")
        .replace(
            new RegExp(`([?&]${SECRET_QUERY_PARAMS}=)[^&\\s]+`, "gi"),
            "$1[REDACTED]",
        )
        .replace(/Bearer\s+[a-zA-Z0-9._\-+/=~%]+/gi, "Bearer [REDACTED]");
}

function isErrorLike(value: unknown): value is ErrorLike {
    return (
        typeof value === "object" &&
        value !== null &&
        "message" in value &&
        typeof (value as { message: unknown }).message === "string"
    );
}

function extractSafeMeta(err: unknown): Pick<SanitizedError, "code" | "syscall"> {
    if (typeof err !== "object" || err === null) return {};
    const record = err as Record<string, unknown>;
    return {
        ...(typeof record.code === "string" && { code: record.code }),
        ...(typeof record.syscall === "string" && { syscall: record.syscall }),
    };
}

export function sanitizedError(error: unknown, depth = 0): SanitizedError {
    if (error instanceof AggregateError) {
        const nested =
            depth < 2 && Array.isArray(error.errors)
                ? error.errors.map((item) => sanitizedError(item, depth + 1))
                : undefined;

        const fallbackMessage =
            nested && nested.length > 0
                ? nested.map((e) => e.message).filter(Boolean).join("; ")
                : "";

        return {
            name: error.name,
            ...extractSafeMeta(error),
            message: scrubText(error.message || fallbackMessage) ?? "",
            stack: scrubText(error.stack),
            ...(nested && { errors: nested }),
        };
    }

    if (error instanceof Error) {
        return {
            name: error.name,
            ...extractSafeMeta(error),
            message: scrubText(error.message) ?? "",
            stack: scrubText(error.stack),
        };
    }

    if (isErrorLike(error)) {
        return {
            name: typeof error.name === "string" ? error.name : "Error",
            ...extractSafeMeta(error),
            message: scrubText(error.message) ?? "",
            stack: typeof error.stack === "string" ? scrubText(error.stack) : undefined,
        };
    }

    return {
        message: scrubText(String(error)) ?? "",
    };
}