import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import generateToken, {
  getCookieOptions,
  revokeToken,
} from '../utils/generateToken.js';
import { extractTokenFromRequest } from '../middleware/authMiddleware.js';

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
export const register = asyncHandler(async (req, res, next) => {
  const { username, email, password, avatar } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
  const trimmedUsername = username.trim();

  const existingUser = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: trimmedUsername }],
  });

  if (existingUser) {
    const conflictField =
      existingUser.email === normalizedEmail ? 'Email' : 'Username';
    return next(new AppError(`${conflictField} is already registered`, 409));
  }

  const user = await User.create({
    username: trimmedUsername,
    email: normalizedEmail,
    password,
    avatar: avatar ? avatar.trim() : '',
  });

  const token = generateToken(user._id);
  res.cookie('token', token, getCookieOptions());

  res.status(201).json({
    success: true,
    token,
    user: user.toSafeObject(),
  });
});

/**
 * @desc    Authenticate user and return JWT
 * @route   POST /api/auth/login
 * @access  Public
 */
export const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    return next(new AppError('Invalid email or password', 401));
  }

  const isPasswordMatch = await user.comparePassword(password);
  if (!isPasswordMatch) {
    return next(new AppError('Invalid email or password', 401));
  }

  const token = generateToken(user._id);
  res.cookie('token', token, getCookieOptions());

  res.status(200).json({
    success: true,
    token,
    user: user.toSafeObject(),
  });
});

/**
 * @desc    Get currently authenticated user profile
 * @route   GET /api/auth/me
 * @access  Private
 */
export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user.toSafeObject ? req.user.toSafeObject() : req.user,
  });
});

/**
 * @desc    Log out user by clearing auth cookie and revoking presented token
 * @route   POST /api/auth/logout
 * @access  Public / Optional Auth
 */
export const logout = asyncHandler(async (req, res) => {
  const token = extractTokenFromRequest(req);
  if (token) {
    revokeToken(token);
  }

  const cookieOptions = getCookieOptions();
  res.clearCookie('token', {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
    path: cookieOptions.path,
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});
