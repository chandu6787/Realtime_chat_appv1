import { validationResult } from 'express-validator';
import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';

/**
 * Collect express-validator errors and forward a 400 AppError if any exist.
 */
export const handleValidationErrors = (req, _res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const formattedErrors = result.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
    }));
    return next(new AppError('Validation failed', 400, formattedErrors));
  }
  next();
};

/**
 * Validate that a route parameter is a valid MongoDB ObjectId.
 * @param {string} paramName
 */
export const validateObjectIdParam = (paramName) => (req, _res, next) => {
  const value = req.params[paramName];
  if (!mongoose.Types.ObjectId.isValid(value)) {
    return next(new AppError(`Invalid ${paramName} format`, 400));
  }
  next();
};
