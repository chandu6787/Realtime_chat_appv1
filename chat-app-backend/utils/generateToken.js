import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const revokedTokens = new Map();

/**
 * Purge expired tokens from the in-memory revocation map.
 */
const purgeExpiredRevocations = () => {
  const now = Date.now();
  for (const [token, expiresAt] of revokedTokens.entries()) {
    if (expiresAt <= now) {
      revokedTokens.delete(token);
    }
  }
};

/**
 * Ensure JWT_SECRET is configured before signing or verifying tokens.
 */
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not defined');
  }
  return secret;
};

/**
 * Generate a signed JWT for a user ID.
 * @param {string|import('mongoose').Types.ObjectId} userId
 * @returns {string}
 */
export const generateToken = (userId) => {
  return jwt.sign(
    { id: userId.toString(), jti: crypto.randomUUID() },
    getJwtSecret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

/**
 * Verify a JWT and check whether it has been revoked.
 * @param {string} token
 * @returns {object} Decoded JWT payload
 */
export const verifyToken = (token) => {
  if (!token) {
    throw new Error('No token provided');
  }

  purgeExpiredRevocations();

  if (revokedTokens.has(token)) {
    const err = new Error('Token has been revoked');
    err.name = 'JsonWebTokenError';
    throw err;
  }

  return jwt.verify(token, getJwtSecret());
};

/**
 * Revoke a JWT until its natural expiration timestamp.
 * @param {string} token
 */
export const revokeToken = (token) => {
  if (!token) return;

  purgeExpiredRevocations();

  const decoded = jwt.decode(token);
  const expiresAt =
    decoded && typeof decoded === 'object' && decoded.exp
      ? decoded.exp * 1000
      : Date.now() + 7 * 24 * 60 * 60 * 1000;

  if (expiresAt > Date.now()) {
    revokedTokens.set(token, expiresAt);
  }
};

/**
 * Cookie options used when setting or clearing the auth cookie.
 */
export const getCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
};

export default generateToken;
