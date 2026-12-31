/**
 * Operational application error with an explicit HTTP status code.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, errors = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    if (errors !== undefined) {
      this.errors = errors;
    }
    Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;
