import type { AccountRole, UserAccountModel, UserModel } from '../../../../model';

// A user as the API returns it: never the password hash.
export interface PublicUser {
  id: string;
  phone: string;
  name: string;
  createdAt: Date;
}

// An account as one user sees it: with their role in it.
export interface UserAccount {
  id: string;
  name: string;
  role: AccountRole;
}

export function toPublicUser(user: UserModel): PublicUser {
  return { id: user.id, phone: user.phone, name: user.name, createdAt: user.createdAt };
}

// Needs the link loaded with its account.
export function toUserAccount(link: UserAccountModel): UserAccount {
  return { id: link.accountId, name: link.account?.name ?? '', role: link.role };
}
