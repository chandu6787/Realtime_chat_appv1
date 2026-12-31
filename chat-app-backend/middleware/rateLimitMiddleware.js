import AppError from '../utils/AppError.js';

/**
 * Create a lightweight fixed-window in-memory rate limiter for Express routes
 * and Socket.io events without extra external dependencies.
 */
export const createRateLimiter = ({
  windowMs = 60 * 1000,
  maxRequests = 30,
  message = 'Too many requests, please try again later',
  keyGenerator = (req) => (req.user?._id ? `user:${req.user._id}` : `ip:${req.ip}`),
}) => {
  const hits = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, windowMs);

  // Allow Node to exit cleanly during graceful shutdown without waiting for timer
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    const key = keyGenerator(req);
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
    }

    entry.count += 1;
    hits.set(key, entry);

    const remaining = Math.max(0, maxRequests - entry.count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > maxRequests) {
      return next(new AppError(message, 429));
    }

    next();
  };
};

/**
 * Auth endpoints rate limiter: 20 requests per 15 minutes per IP.
 */
export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many authentication attempts, please try again later',
  keyGenerator: (req) => `auth:${req.ip}`,
});

/**
 * Message sending rate limiter: 30 messages per 60 seconds per user.
 */
export const messageRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
  message: 'Message rate limit exceeded, please slow down',
});

/**
 * Room creation/mutation rate limiter: 20 requests per minute per user.
 */
export const roomMutationRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 20,
  message: 'Too many room actions, please slow down',
});

/**
 * Simple fixed-window rate limiter helper for Socket.io events (keyed by userId).
 */
export const createSocketRateLimiter = ({ windowMs = 10 * 1000, maxEvents = 15 } = {}) => {
  const buckets = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, Math.max(windowMs, 30 * 1000));

  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (key) => {
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
    }
    entry.count += 1;
    buckets.set(key, entry);
    return entry.count <= maxEvents;
  };
};
