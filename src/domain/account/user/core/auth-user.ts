import type { AccountRole } from '../../../../model';

// Who is calling: what the access token says, once AuthGuard has checked it.
//
// A token from login has no account. The caller picks one with
// POST /auth/select-account, which issues a token carrying that account and
// their role in it (as in osebo). Routes that work inside an account need such
// a token: AccountGuard checks for it.
//
// It lives in the user module, not auth, because every module under the user
// (auth, shop and the shop's own modules) needs to know who is calling.
export interface AuthUser {
  id: string;
  phone: string;
  accountId: string | null;
  accountRole: AccountRole | null;
}
