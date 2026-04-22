import { Router, Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { rateLimiter } from '../middleware/rate-limit.middleware';

const router = Router();

// Re-usable cookie settings
const cookieOptionsBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
};

const setAuthCookies = (res: Response, access: string, refresh: string) => {
  res.cookie('access_token', access, {
    ...cookieOptionsBase,
    maxAge: 15 * 60 * 1000, // 15 mins
  });
  
  res.cookie('refresh_token', refresh, {
    ...cookieOptionsBase,
    path: '/api/auth/refresh', // Strict explicit path for refresh
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
};

router.post('/register', rateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, name, password } = req.body;
    if (!email || !name || !password) {
      res.status(400).json({ success: false, error: 'Thiếu thông tin đăng ký.' });
      return;
    }

    const result = await AuthService.register(email, name, password);
    setAuthCookies(res, result.accessToken, result.refreshToken);

    res.status(201).json({
      success: true,
      data: {
        user: result.user,
        needsOnboarding: result.needsOnboarding
      }
    });
  } catch (error: any) {
    if (error.message === 'Email này đã được đăng ký.') {
      res.status(409).json({ success: false, error: 'Email này đã được đăng ký. Bạn có muốn đăng nhập không?' });
      return;
    }
    next(error);
  }
});

router.post('/login', rateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ success: false, error: 'Vui lòng nhập đủ email và mật khẩu.' });
      return;
    }

    const result = await AuthService.login(email, password);
    setAuthCookies(res, result.accessToken, result.refreshToken);

    res.status(200).json({
      success: true,
      data: {
        user: result.user,
        workspace: result.workspace
      }
    });
  } catch (error: any) {
    if (error.message.includes('Tài khoản tạm khóa')) {
      const lockedUntil = new Date();
      lockedUntil.setMinutes(lockedUntil.getMinutes() + 15);
      res.status(423).json({ success: false, error: error.message, data: { lockedUntil: lockedUntil.toISOString() }});
      return;
    }
    if (error.message === 'Email hoặc mật khẩu không đúng.') {
      res.status(401).json({ success: false, error: error.message });
      return;
    }
    next(error);
  }
});

router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const refreshToken = req.cookies?.refresh_token;
    if (!refreshToken) {
      res.status(401).json({ success: false, error: 'No refresh token' });
      return;
    }

    const result = await AuthService.refresh(refreshToken);
    setAuthCookies(res, result.accessToken, result.refreshToken);

    res.status(200).json({
      success: true,
      data: {
        user: result.user
      }
    });
  } catch (error: any) {
    res.status(401).json({ success: false, error: 'Phiên làm việc hết hạn.' });
  }
});

router.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const refreshToken = req.cookies?.refresh_token;
    if (refreshToken) {
      await AuthService.logout(refreshToken);
    }
    
    // Clear cookies
    res.clearCookie('access_token', cookieOptionsBase);
    res.clearCookie('refresh_token', { ...cookieOptionsBase, path: '/api/auth/refresh' });

    res.status(200).json({ success: true });
  } catch (error: any) {
    next(error);
  }
});

export default router;
