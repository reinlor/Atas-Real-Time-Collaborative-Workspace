import { env } from '@/config/env';
import { ApiError, type ApiErrorPayload } from '@/types/api';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiRequestOptions<TBody = undefined> {
  method?: HttpMethod;
  body?: TBody;
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
  signal?: AbortSignal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function extractErrorPayload(data: unknown): ApiErrorPayload | undefined {
  if (!isRecord(data)) return undefined;

  const nestedError = isRecord(data.error) ? data.error : undefined;

  return {
    success: typeof data.success === 'boolean' ? data.success : undefined,
    status: typeof data.status === 'string' ? data.status : undefined,
    statusCode: typeof data.statusCode === 'number' ? data.statusCode : undefined,
    message:
      typeof nestedError?.message === 'string'
        ? nestedError.message
        : typeof data.message === 'string'
          ? data.message
          : undefined,
    error: typeof data.error === 'string' ? data.error : undefined,
    code: typeof nestedError?.code === 'string' ? nestedError.code : undefined,
  };
}

function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${env.apiBaseUrl}${normalizedPath}`;
}

export async function apiRequest<TResponse, TBody = undefined>(
  path: string,
  options: ApiRequestOptions<TBody> = {},
): Promise<TResponse> {
  const {
    method = 'GET',
    body,
    headers = {},
    credentials = 'include',
    signal,
  } = options;

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(buildApiUrl(path), {
      method,
      headers: requestHeaders,
      credentials,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Unable to reach the server. Please check your connection.';
    throw new ApiError(message, 0);
  }

  let parsedBody: unknown = undefined;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      parsedBody = (await response.json()) as unknown;
    } catch {
      parsedBody = undefined;
    }
  }

  if (!response.ok) {
    const errorPayload = extractErrorPayload(parsedBody);
    const errorMessage =
      errorPayload?.message ||
      errorPayload?.error ||
      `Request failed with status ${response.status}`;
    throw new ApiError(errorMessage, response.status, errorPayload);
  }

  if (isRecord(parsedBody) && parsedBody.success === false) {
    const errorPayload = extractErrorPayload(parsedBody);
    throw new ApiError(
      errorPayload?.message || 'The server reported that the request failed.',
      response.status,
      errorPayload,
    );
  }

  if (isRecord(parsedBody) && parsedBody.success === true && 'data' in parsedBody) {
    return parsedBody.data as TResponse;
  }

  return parsedBody as TResponse;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
