import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../lib/prisma';
// Types are inferred from Prisma Client

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'secret';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'secret';
const ACCESS_EXP_STR = process.env.JWT_ACCESS_EXPIRES_IN || '15m';

interface LoginResponse {
  user: { id: string; email: string; name: string };
  workspace?: { id: string; name: string; role: string };
  accessToken: string;
  refreshToken: string;
}

export class AuthService {
  /**
   * Đăng ký tài khoản mới và trả về access/refresh tokens.
   */
  static async register(email: string, name: string, passwordString: string) {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new Error('Email này đã được đăng ký.');
    }

    const salt = await bcrypt.genSalt(12); // PRD: bcrypt cost factor >= 12
    const password_hash = await bcrypt.hash(passwordString, salt);

    const user = await prisma.user.create({
      data: { email, name, password_hash }
    });

    const { accessToken, refreshToken, plainRefreshToken } = await this.generateTokens(user.id);

    return {
      user: { id: user.id, email: user.email, name: user.name },
      needsOnboarding: true,
      accessToken,
      refreshToken: plainRefreshToken, // Will be set in cookie, we return unhashed
    };
  }

  /**
   * Cấp phát cặp tokens mới và lưu refresh token đã hash vào DB.
   */
  private static async generateTokens(userId: string) {
    const accessToken = jwt.sign({ userId }, JWT_ACCESS_SECRET, { expiresIn: ACCESS_EXP_STR as any });
    
    // Refresh token is a random opaque uuid
    const plainRefreshToken = uuidv4();
    const tokenHash = await bcrypt.hash(plainRefreshToken, 10);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    const refreshToken = await prisma.refreshToken.create({
      data: {
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
      }
    });

    return { accessToken, refreshToken, plainRefreshToken };
  }

  /**
   * Xác thực và đăng nhập. Kiểm tra account_lock.
   */
  static async login(email: string, passwordString: string): Promise<LoginResponse> {
    const user = await prisma.user.findUnique({ where: { email } });
    
    if (!user) {
      throw new Error('Email hoặc mật khẩu không đúng.');
    }

    // Check lock
    if (user.account_locked_until && user.account_locked_until > new Date()) {
      throw new Error(`Tài khoản tạm khóa. Thử lại sau ${user.account_locked_until.toISOString()}`);
    }

    const isMatch = await bcrypt.compare(passwordString, user.password_hash);
    if (!isMatch) {
      const attempts = user.failed_login_attempts + 1;
      let updateData: any = { failed_login_attempts: attempts };
      
      if (attempts >= 5) {
        const lockUntil = new Date();
        lockUntil.setMinutes(lockUntil.getMinutes() + 15);
        updateData.account_locked_until = lockUntil;
      }
      
      await prisma.user.update({ where: { id: user.id }, data: updateData });
      
      if (attempts >= 5) {
         throw new Error(`Tài khoản tạm khóa 15 phút do nhập sai 5 lần.`);
      }
      throw new Error('Email hoặc mật khẩu không đúng.');
    }

    // Reset attempts on success
    await prisma.user.update({
      where: { id: user.id },
      data: { failed_login_attempts: 0, account_locked_until: null }
    });

    // Check workspace context
    const membership = await prisma.workspaceMember.findFirst({
      where: { user_id: user.id },
      include: { workspace: true },
      orderBy: { joined_at: 'desc' }
    });

    const { accessToken, plainRefreshToken } = await this.generateTokens(user.id);

    return {
      user: { id: user.id, email: user.email, name: user.name },
      workspace: membership ? {
        id: membership.workspace.id,
        name: membership.workspace.name,
        role: membership.role
      } : undefined,
      accessToken,
      refreshToken: plainRefreshToken
    };
  }

  /**
   * Refreshes the access token using the unhashed refresh token from cookie.
   */
  static async refresh(plainRefreshToken: string) {
    if (!plainRefreshToken) throw new Error('No refresh token provided');

    // Find valid tokens (could be heavily optimized, but fine for MVP)
    // We fetch tokens that haven't expired or been revoked
    const validTokens = await prisma.refreshToken.findMany({
      where: {
        revoked_at: null,
        expires_at: { gt: new Date() }
      },
      include: { user: true }
    });

    let matchedToken = null;
    let user = null;

    for (const token of validTokens) {
      const isMatch = await bcrypt.compare(plainRefreshToken, token.token_hash);
      if (isMatch) {
        matchedToken = token;
        user = token.user;
        break;
      }
    }

    if (!matchedToken || !user) {
      throw new Error('Refresh token không hợp lệ hoặc đã hết hạn.');
    }

    // Revoke old token
    await prisma.refreshToken.update({
      where: { id: matchedToken.id },
      data: { revoked_at: new Date() }
    });

    // Generate new pair
    const { accessToken, plainRefreshToken: newPlainRefresh } = await this.generateTokens(user.id);

    return {
      user: { id: user.id, email: user.email, name: user.name },
      accessToken,
      refreshToken: newPlainRefresh
    };
  }

  /**
   * Logout user by revoking token
   */
  static async logout(plainRefreshToken: string) {
    if (!plainRefreshToken) return;
    
    // In MVP: best effort to revoke. We don't throw if invalid.
    const validTokens = await prisma.refreshToken.findMany({
      where: { revoked_at: null }
    });

    for (const token of validTokens) {
      const isMatch = await bcrypt.compare(plainRefreshToken, token.token_hash);
      if (isMatch) {
        await prisma.refreshToken.update({
          where: { id: token.id },
          data: { revoked_at: new Date() }
        });
        break;
      }
    }
  }
}
