import { AccountModel, AccountRole, UserAccountModel, UserModel } from '../../../../../model';
import { AccountRepository } from '../../../core/account.repo';
import { hashPassword } from '../password';
import { MemberCreationStrategy } from '../strategies/member-creation.strategy';
import { OwnerCreationStrategy } from '../strategies/owner-creation.strategy';
import { UserAccountRepository } from '../user-account.repo';
import { AlreadyInAccountError, PhoneTakenError } from '../user.errors';
import { NewUser, UserRepository } from '../user.repo';

// Users, accounts and who is in which account, in memory, behind fakes of the
// three repositories. The fakes enforce the same unique indexes the database
// does, so a spec sees the same errors the real repositories raise.
//
// Specs that use this must mock typeorm-transactional (the strategies use
// @Transactional()).
export function userTestKit() {
  const users: UserModel[] = [];
  const accounts: AccountModel[] = [];
  const links: UserAccountModel[] = [];

  const withAccount = (link: UserAccountModel) =>
    Object.assign(new UserAccountModel(), link, {
      account: accounts.find((a) => a.id === link.accountId),
    });
  const withUser = (link: UserAccountModel) =>
    Object.assign(new UserAccountModel(), link, { user: users.find((u) => u.id === link.userId) });

  const userRepository = {
    findByPhone: jest.fn(async (phone: string) => users.find((u) => u.phone === phone) ?? null),
    findByPhoneWithPassword: jest.fn(
      async (phone: string) => users.find((u) => u.phone === phone) ?? null,
    ),
    findById: jest.fn(async (id: string) => users.find((u) => u.id === id) ?? null),
    create: jest.fn(async (user: NewUser) => {
      if (users.some((u) => u.phone === user.phone)) throw new PhoneTakenError(user.phone);
      const saved = Object.assign(new UserModel(), {
        ...user,
        id: `user-${users.length + 1}`,
        createdAt: new Date(),
      });
      users.push(saved);
      return saved;
    }),
  };

  const accountRepository = {
    create: jest.fn(async (name: string) => {
      const account = Object.assign(new AccountModel(), {
        id: `account-${accounts.length + 1}`,
        name,
        createdAt: new Date(),
      });
      accounts.push(account);
      return account;
    }),
    findById: jest.fn(async (id: string) => accounts.find((a) => a.id === id) ?? null),
  };

  const userAccountRepository = {
    create: jest.fn(async (userId: string, accountId: string, role: AccountRole) => {
      if (links.some((l) => l.userId === userId && l.accountId === accountId)) {
        throw new AlreadyInAccountError(userId, accountId);
      }
      const link = Object.assign(new UserAccountModel(), {
        id: `link-${links.length + 1}`,
        userId,
        accountId,
        role,
        createdAt: new Date(),
      });
      links.push(link);
      return link;
    }),
    find: jest.fn(async (userId: string, accountId: string) => {
      const link = links.find((l) => l.userId === userId && l.accountId === accountId);
      return link ? withAccount(link) : null;
    }),
    findForUser: jest.fn(async (userId: string) =>
      links.filter((l) => l.userId === userId).map(withAccount),
    ),
    findMembers: jest.fn(async (accountId: string) =>
      links.filter((l) => l.accountId === accountId).map(withUser),
    ),
  };

  const repositories = [
    userRepository as unknown as UserRepository,
    userAccountRepository as unknown as UserAccountRepository,
    accountRepository as unknown as AccountRepository,
  ] as const;

  return {
    users,
    accounts,
    links,
    userRepository,
    accountRepository,
    userAccountRepository,
    ownerCreation: new OwnerCreationStrategy(...repositories),
    memberCreation: new MemberCreationStrategy(...repositories),

    // An account with one user in it, straight into the fakes.
    async seed(phone: string, password: string, accountName: string, role: AccountRole = 'owner') {
      const user = await userRepository.create({ phone, name: 'Seeded', passwordHash: await hashPassword(password) });
      const account = await accountRepository.create(accountName);
      await userAccountRepository.create(user.id, account.id, role);
      return { user, account };
    },
  };
}
