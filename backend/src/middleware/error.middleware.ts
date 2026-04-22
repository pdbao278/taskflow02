import { Request, Response, NextFunction } from 'express';

/**
 * Global error handler middleware.
 * Never expose stack traces to client (NFR-03 security).
 */
export function errorMiddleware(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[Error]', err.message, err.stack);

  // Don't expose internal error details to client
  res.status(500).json({
    success: false,
    error: 'Đã có lỗi xảy ra từ máy chủ.',
  });
}
