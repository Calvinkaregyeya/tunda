import { Transactional } from 'typeorm-transactional';
import { AccountModel, AccountRole, UserModel } from '../../../../../model';
import { hashPassword } from '../password';
import { toPhone } from '../phone';
import { UserAccount } from '../public-user';
import { UserAccountRepository } from '../user-account.repo';
import { PhoneTakenError } from '../user.errors';
import { UserRepository } from '../user.repo';

export interface NewUserInput {
  phone: string;
  name: string;
  password: string;
}

export interface CreatedUser {
  user: UserModel;
  account: UserAccount;
}

// A user is created in one of two ways: by signing up (OwnerCreationStrategy)
// or by being added to a shop (MemberCreationStrategy). Both check the phone,
// hash the password, save the user and put them in an account; they differ
// only in which account and as what. Callers pick one by name: there is no
// factory, because nothing at runtime chooses between them.
//
// A phone number that's already taken is always a conflict, whichever way the
// user is being created: an existing user is never reused.
export abstract class UserCreationStrategy<Context> {
  constructor(
    protected readonly userRepository: UserRepository,
    protected readonly userAccountRepository: UserAccountRepository,
  ) {}

  // The user and their place in the account: all the rows or none.
  @Transactional()
  async create(input: NewUserInput, context: Context): Promise<CreatedUser> {
    const phone = toPhone(input.phone);
    // The unique index on users.phone is the real guard (UserRepository turns
    // it into the same error); checking first saves hashing a password for nothing.
    if (await this.userRepository.findByPhone(phone)) throw new PhoneTakenError(phone);

    const user = await this.userRepository.create({
      phone,
      name: input.name.trim(),
      passwordHash: await hashPassword(input.password),
    });
    const { account, role } = await this.joinAccount(context);
    await this.userAccountRepository.create(user.id, account.id, role);
    return { user, account: { id: account.id, name: account.name, role } };
  }

  // The account the new user goes into, and their role in it.
  protected abstract joinAccount(context: Context): Promise<{ account: AccountModel; role: AccountRole }>;
}
