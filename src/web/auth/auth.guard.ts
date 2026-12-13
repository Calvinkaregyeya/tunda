import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AuthService } from '../../domain/account/user/auth/auth.service';
import type { AuthUser } from '../../domain/account/user/core/auth-user';
import { IS_PUBLIC_KEY } from './public.decorator';

export type AuthRequest = Request & { user: AuthUser };

// Applied to every route (see app.module.ts). A route needs
// `Authorization: Bearer <access token>` unless it's marked @Public().
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const [scheme, token] = request.header('authorization')?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Send an access token: Authorization: Bearer <token>');
    }

    // Throws InvalidTokenError (401) for a bad or expired token.
    request.user = await this.authService.verifyToken(token);
    return true;
  }
}
