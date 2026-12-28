export interface ApiErrorPayload {
  success?: boolean;
  status?: string;
  statusCode?: number;
  message?: string;
  error?: string;
  code?: string;
}

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly payload?: ApiErrorPayload;

  constructor(message: string, statusCode: number, payload?: ApiErrorPayload) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.payload = payload;
  }
}
