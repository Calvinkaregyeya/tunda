import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserModel } from '../../model';
import { AuthUser, PublicUser } from './auth-user';
import { normalizeEmail } from './email';
import { EmailTakenError, InvalidCredentialsError, InvalidTokenError } from './auth.errors';
import { hashPassword, NO_USER_HASH, verifyPassword } from './password';
import { UserRepository } from './user.repo';

export interface SignedIn {
  accessToken: string;
  user: PublicUser;
}

interface TokenPayload {
  sub: string;
  email: string;
}

// Accounts and access tokens. Users come before shops: the shop domain uses
// users (a shop's owners are users), and nothing here knows about shops.
@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly jwtService: JwtService,
  ) {}

  async register(email: string, name: string, password: string): Promise<SignedIn> {
    const normalized = normalizeEmail(email);
    if (await this.userRepository.findByEmail(normalized)) {
      throw new EmailTakenError(normalized);
    }
    const user = await this.userRepository.create({
      email: normalized,
      name: name.trim(),
      passwordHash: await hashPassword(password),
    });
    return this.signIn(user);
  }

  async login(email: string, password: string): Promise<SignedIn> {
    const user = await this.userRepository.findByEmailWithPassword(normalizeEmail(email));
    const matches = await verifyPassword(password, user?.passwordHash ?? NO_USER_HASH);
    if (!user || !matches) throw new InvalidCredentialsError();
    return this.signIn(user);
  }

  async verifyToken(token: string): Promise<AuthUser> {
    try {
      const payload = await this.jwtService.verifyAsync<TokenPayload>(token);
      return { id: payload.sub, email: payload.email };
    } catch {
      throw new InvalidTokenError();
    }
  }

  // A token for a user who no longer exists is no longer valid.
  async me(userId: string): Promise<PublicUser> {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new InvalidTokenError();
    return toPublicUser(user);
  }

  private async signIn(user: UserModel): Promise<SignedIn> {
    const payload: TokenPayload = { sub: user.id, email: user.email };
    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: toPublicUser(user),
    };
  }
}

function toPublicUser(user: UserModel): PublicUser {
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
}
