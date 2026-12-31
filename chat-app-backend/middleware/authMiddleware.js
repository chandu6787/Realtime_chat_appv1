import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyToken } from '../utils/generateToken.js';

/**
 * Extract JWT from Authorization Bearer header or httpOnly cookie.
 * @param {import('express').Request} req
 * @returns {string|null}
 */
export const extractTokenFromRequest = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }

  return null;
};

/**
 * Express middleware that verifies the JWT and attaches req.user.
 */
export const protect = asyncHandler(async (req, _res, next) => {
  const token = extractTokenFromRequest(req);

  if (!token) {
    return next(new AppError('Not authorized, authentication token missing', 401));
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch (error) {
    const message =
      error.name === 'TokenExpiredError'
        ? 'Session expired, please log in again'
        : 'Not authorized, invalid token';
    return next(new AppError(message, 401));
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user) {
    return next(new AppError('Not authorized, user no longer exists', 401));
  }

  req.user = user;
  req.token = token;
  next();
});

export default protect;
