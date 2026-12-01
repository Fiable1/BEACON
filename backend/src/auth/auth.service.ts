import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { MailService } from '../mail/mail.service';
import { PasswordService } from './password.service';
import {
  hashToken,
  parseDurationSeconds,
  randomToken,
} from '../common/utils';
import { AuthUser } from '../common/types';

type UserWithRole = Prisma.UserGetPayload<{
  include: {
    role: { include: { permissions: { include: { permission: true } } } };
  };
}>;

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUser;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly dummyHash: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly passwords: PasswordService,
    private readonly audit: AuditLogsService,
    private readonly mail: MailService,
  ) {
    this.dummyHash = this.passwords.hash('beacon-timing-equalisation-value');
  }

  async login(emailInput: string, password: string, ip?: string, userAgent?: string): Promise<AuthSession> {
    const email = emailInput.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });

    if (!user) {
      await this.passwords.verify(await this.dummyHash, password);
      await this.auditFailure(email, ip, userAgent, 'unknown account');
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (user.status !== 'ACTIVE') {
      await this.auditFailure(email, ip, userAgent, 'disabled account');
      throw new UnauthorizedException('This account is disabled. Contact a system administrator.');
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      await this.auditFailure(email, ip, userAgent, 'account locked');
      throw new HttpException(
        'Too many failed sign-in attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const valid = await this.passwords.verify(user.passwordHash, password);
    if (!valid) {
      const maxAttempts = this.config.get<number>('AUTH_MAX_FAILED_ATTEMPTS') ?? 5;
      const attempts = user.failedLoginAttempts + 1;
      const lockMinutes = this.config.get<number>('AUTH_LOCK_MINUTES') ?? 15;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil: attempts >= maxAttempts ? new Date(Date.now() + lockMinutes * 60_000) : null,
        },
      });
      await this.auditFailure(email, ip, userAgent, 'invalid password');
      throw new UnauthorizedException('Invalid email or password.');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: now },
    });

    const session = await this.createSession(user, ip, userAgent, randomUUID());
    await this.audit.record({
      actorId: user.id,
      actorEmail: user.email,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'auth',
      method: 'POST',
      path: '/api/v1/auth/login',
      ip,
      userAgent,
    });
    return session;
  }

  async refresh(rawToken: string, ip?: string, userAgent?: string): Promise<AuthSession> {
    if (!rawToken) throw new UnauthorizedException('A refresh token is required.');
    const tokenHash = hashToken(rawToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      },
    });

    if (!stored) throw new UnauthorizedException('Invalid refresh token.');

    if (stored.revokedAt || stored.replacedByTokenId) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('This session is no longer valid. Please sign in again.');
    }
    if (stored.expiresAt <= new Date()) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Your session has expired. Please sign in again.');
    }
    if (stored.user.status !== 'ACTIVE' || stored.user.deletedAt) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Your account is unavailable.');
    }

    const newRaw = randomToken();
    const days = this.config.get<number>('REFRESH_TOKEN_TTL_DAYS') ?? 7;
    let created: { id: string };

    try {
      created = await this.prisma.$transaction(async (tx) => {
        const replacement = await tx.refreshToken.create({
          data: {
            userId: stored.userId,
            tokenHash: hashToken(newRaw),
            familyId: stored.familyId,
            expiresAt: new Date(Date.now() + days * 86_400_000),
            ip,
            userAgent: userAgent?.slice(0, 500),
          },
          select: { id: true },
        });
        const claimed = await tx.refreshToken.updateMany({
          where: { id: stored.id, revokedAt: null, replacedByTokenId: null },
          data: { revokedAt: new Date(), replacedByTokenId: replacement.id },
        });
        if (claimed.count !== 1) throw new Error('REFRESH_REUSE');
        return replacement;
      });
    } catch (error) {
      if ((error as Error).message === 'REFRESH_REUSE') {
        await this.revokeFamily(stored.familyId);
        throw new UnauthorizedException('This session is no longer valid. Please sign in again.');
      }
      throw error;
    }

    return {
      accessToken: await this.signAccessToken(stored.user),
      refreshToken: newRaw,
      expiresIn: parseDurationSeconds(this.config.get<string>('JWT_ACCESS_TTL'), 900),
      user: this.toAuthUser(stored.user),
    };
  }

  async logout(rawToken: string | undefined, userId?: string): Promise<{ message: string }> {
    if (rawToken) {
      const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(rawToken) } });
      if (stored) await this.revokeFamily(stored.familyId);
    }
    if (userId) {
      await this.audit.record({
        actorId: userId,
        action: 'AUTH_LOGOUT',
        entityType: 'auth',
        method: 'POST',
        path: '/api/v1/auth/logout',
      });
    }
    return { message: 'Signed out.' };
  }

  async logoutAll(userId: string): Promise<{ message: string }> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { message: 'All sessions have been signed out.' };
  }

  async forgotPassword(emailInput: string): Promise<{ message: string }> {
    const email = emailInput.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({ where: { email, deletedAt: null, status: 'ACTIVE' } });
    const generic = {
      message: 'If an account exists for that email address, a password reset link has been sent.',
    };
    if (!user) return generic;

    await this.prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
    const raw = randomToken(32);
    const minutes = this.config.get<number>('PASSWORD_RESET_TTL_MINUTES') ?? 60;
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + minutes * 60_000),
      },
    });

    const frontend = this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const resetUrl = `${frontend.replace(/\/$/, '')}/admin/reset-password?token=${encodeURIComponent(raw)}`;
    const built = this.mail.buildPasswordReset({
      name: user.firstName,
      resetUrl,
      expiresMinutes: minutes,
    });
    await this.mail.send({ to: [user.email], ...built });
    await this.audit.record({
      actorId: user.id,
      actorEmail: user.email,
      action: 'AUTH_PASSWORD_RESET_REQUESTED',
      entityType: 'auth',
      method: 'POST',
      path: '/api/v1/auth/forgot-password',
    });
    return generic;
  }

  async resetPassword(rawToken: string, password: string): Promise<{ message: string }> {
    const tokenHash = hashToken(rawToken);
    const stored = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (!stored || stored.usedAt || stored.expiresAt <= new Date() || stored.user.deletedAt) {
      throw new BadRequestException('This password reset link is invalid or has expired.');
    }

    const passwordHash = await this.passwords.hash(password);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: stored.userId },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          mustChangePassword: false,
        },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: stored.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await this.audit.record({
      actorId: stored.userId,
      actorEmail: stored.user.email,
      action: 'AUTH_PASSWORD_RESET_COMPLETED',
      entityType: 'auth',
      method: 'POST',
      path: '/api/v1/auth/reset-password',
    });
    return { message: 'Your password has been updated. You can now sign in.' };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<{ message: string }> {
    const user = await this.prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!user) throw new UnauthorizedException('Your account is unavailable.');
    const valid = await this.passwords.verify(user.passwordHash, currentPassword);
    if (!valid) throw new BadRequestException('Your current password is incorrect.');

    const passwordHash = await this.passwords.hash(newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: false } }),
      this.prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    await this.audit.record({
      actorId: user.id,
      actorEmail: user.email,
      action: 'AUTH_PASSWORD_CHANGED',
      entityType: 'auth',
      method: 'POST',
      path: '/api/v1/auth/change-password',
    });
    return { message: 'Your password has been changed. Please sign in again.' };
  }

  async getProfile(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, status: 'ACTIVE' },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!user) throw new UnauthorizedException('Your account is unavailable.');
    return this.toAuthUser(user);
  }

  private async createSession(user: UserWithRole, ip: string | undefined, userAgent: string | undefined, familyId: string): Promise<AuthSession> {
    const rawRefresh = randomToken();
    const days = this.config.get<number>('REFRESH_TOKEN_TTL_DAYS') ?? 7;
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawRefresh),
        familyId,
        expiresAt: new Date(Date.now() + days * 86_400_000),
        ip,
        userAgent: userAgent?.slice(0, 500),
      },
    });

    return {
      accessToken: await this.signAccessToken(user),
      refreshToken: rawRefresh,
      expiresIn: parseDurationSeconds(this.config.get<string>('JWT_ACCESS_TTL'), 900),
      user: this.toAuthUser(user),
    };
  }

  private signAccessToken(user: { id: string; email: string; role: { name: string } }): Promise<string> {
    return this.jwt.signAsync(
      { sub: user.id, email: user.email, role: user.role.name, type: 'access' },
      { expiresIn: (this.config.get<string>('JWT_ACCESS_TTL') ?? '15m') as never },
    );
  }

  private toAuthUser(user: UserWithRole): AuthUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roleId: user.roleId,
      roleName: user.role.name,
      permissions: user.role.permissions.map((entry) => entry.permission.key),
    };
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async auditFailure(email: string, ip?: string, userAgent?: string, reason?: string): Promise<void> {
    this.logger.warn(`Failed sign-in for ${email}${reason ? ` (${reason})` : ''}`);
    await this.audit.record({
      actorEmail: email,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'auth',
      method: 'POST',
      path: '/api/v1/auth/login',
      ip,
      userAgent,
      metadata: { reason },
    });
  }
}
