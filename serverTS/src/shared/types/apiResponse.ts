export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
    status: string,
    statusCode: number,
    message: string, 
    stack?: object
}

export type ApiResponse<T> =
| ApiSuccessResponse<T>
| ApiErrorResponse