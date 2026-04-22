import rateLimit from 'express-rate-limit';

/**
 * Rate limiter: 100 requests per minute per IP (NFR-03)
 */
export const rateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.',
  },
});
