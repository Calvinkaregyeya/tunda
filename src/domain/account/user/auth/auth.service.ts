import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AccountRole, UserModel } from '../../../../model';
import { AccountNotFoundError } from '../../core/account.errors';
import { AuthUser } from '../core/auth-user';
import { NO_USER_HASH, verifyPassword } from '../core/password';
import { toPhone } from '../core/phone';
import { PublicUser, toPublicUser, toUserAccount, UserAccount } from '../core/public-user';
import { OwnerCreationStrategy } from '../core/strategies/owner-creation.strategy';
import { NewUserInput } from '../core/strategies/user-creation.strategy';
import { UserAccountRepository } from '../core/user-account.repo';
import { UserRepository } from '../core/user.repo';
import { InvalidCredentialsError, InvalidTokenError } from './auth.errors';

// Signed in, but not yet inside an account: the token can only list accounts
// and choose one.
export interface SignedIn {
  accessToken: string;
  user: PublicUser;
  accounts: UserAccount[];
}

// Signed in to one account: the token carries it and the user's role in it.
export interface InAccount {
  accessToken: string;
  user: PublicUser;
  account: UserAccount;
}

export interface Me extends PublicUser {
  accounts: UserAccount[];
}

interface TokenPayload {
  sub: string;
  phone: string;
  accountId?: string;
  accountRole?: AccountRole;
}

// Signing up, signing in, choosing which account to work in, and access
// tokens. Auth sits under the user: it creates and reads users, and the user
// module knows nothing about it.
@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly userAccountRepository: UserAccountRepository,
    private readonly ownerCreation: OwnerCreationStrategy,
    private readonly jwtService: JwtService,
  ) {}

  // A new user, with a new account they own, already chosen.
  async signUp(input: NewUserInput & { accountName: string }): Promise<InAccount> {
    const { user, account } = await this.ownerCreation.create(input, {
      accountName: input.accountName,
    });
    return {
      accessToken: await this.issueToken(user, account),
      user: toPublicUser(user),
      account,
    };
  }

  async login(phone: string, password: string): Promise<SignedIn> {
    const user = await this.userRepository.findByPhoneWithPassword(phoneOrNothing(phone));
    const matches = await verifyPassword(password, user?.passwordHash ?? NO_USER_HASH);
    if (!user || !matches) throw new InvalidCredentialsError();

    return {
      accessToken: await this.issueToken(user),
      user: toPublicUser(user),
      accounts: await this.accounts(user.id),
    };
  }

  // A token for one of the caller's accounts. An account they're not in gets
  // the same 404 as one that doesn't exist.
  async selectAccount(caller: AuthUser, accountId: string): Promise<InAccount> {
    const [user, link] = await Promise.all([
      this.userRepository.findById(caller.id),
      this.userAccountRepository.find(caller.id, accountId),
    ]);
    if (!user) throw new InvalidTokenError();
    if (!link) throw new AccountNotFoundError(accountId);

    const account = toUserAccount(link);
    return {
      accessToken: await this.issueToken(user, account),
      user: toPublicUser(user),
      account,
    };
  }

  async verifyToken(token: string): Promise<AuthUser> {
    try {
      const payload = await this.jwtService.verifyAsync<TokenPayload>(token);
      return {
        id: payload.sub,
        phone: payload.phone,
        accountId: payload.accountId ?? null,
        accountRole: payload.accountRole ?? null,
      };
    } catch {
      throw new InvalidTokenError();
    }
  }

  // A token for a user who no longer exists is no longer valid.
  async me(userId: string): Promise<Me> {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new InvalidTokenError();
    return { ...toPublicUser(user), accounts: await this.accounts(user.id) };
  }

  private issueToken(user: UserModel, account?: UserAccount): Promise<string> {
    const payload: TokenPayload = {
      sub: user.id,
      phone: user.phone,
      ...(account && { accountId: account.id, accountRole: account.role }),
    };
    return this.jwtService.signAsync(payload);
  }

  private async accounts(userId: string): Promise<UserAccount[]> {
    const links = await this.userAccountRepository.findForUser(userId);
    return links.map(toUserAccount);
  }
}

// Signing in with a malformed number is just a wrong phone number, not a 422:
// the response must not say whether a number is registered or merely misspelled.
function phoneOrNothing(raw: string): string {
  try {
    return toPhone(raw);
  } catch {
    return '';
  }
}
