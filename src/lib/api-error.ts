/** An error that is safe to show to the visitor. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, code = "BAD_REQUEST") => new ApiError(400, code, message);
export const unauthorized = (message = "Please log in to continue.") =>
  new ApiError(401, "UNAUTHORIZED", message);
export const forbidden = (message = "You don't have access to this.", code = "FORBIDDEN") =>
  new ApiError(403, code, message);
export const notFound = (what = "Page") => new ApiError(404, "NOT_FOUND", `${what} not found.`);
export const conflict = (message: string, code = "CONFLICT") => new ApiError(409, code, message);
export const unavailable = (message: string, code = "UNAVAILABLE") => new ApiError(503, code, message);
