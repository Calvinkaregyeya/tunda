// @Transactional() is a no-op here: this spec is about what the service decides.
jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
}));

import { AccountRepository } from '../../../core/account.repo';
import { UserAccountRepository } from '../user-account.repo';
import { UserService } from '../user.service';
import { userTestKit } from './user-test-kit';

describe('UserService', () => {
  function setup() {
    const kit = userTestKit();
    const service = new UserService(
      kit.accountRepository as unknown as AccountRepository,
      kit.userAccountRepository as unknown as UserAccountRepository,
    );
    return { kit, service };
  }

  it('lets a user open another account, which they own: a user can be in many accounts', async () => {
    const { kit, service } = setup();
    const { user } = await kit.seed('+256772000001', 'correct horse', 'Nakato Traders');

    const opened = await service.open(user.id, ' Nakato Wholesale ');

    expect(opened).toEqual({ id: 'account-2', name: 'Nakato Wholesale', role: 'owner' });
    await expect(service.list(user.id)).resolves.toEqual([
      { id: 'account-1', name: 'Nakato Traders', role: 'owner' },
      { id: 'account-2', name: 'Nakato Wholesale', role: 'owner' },
    ]);
  });

  it('lists who is in an account, with their roles', async () => {
    const { kit, service } = setup();
    const { account } = await kit.seed('+256772000001', 'correct horse', 'Nakato Traders');
    await kit.memberCreation.create(
      { phone: '+256772000002', name: 'Joseph', password: 'joseph first pass' },
      { accountId: account.id },
    );

    const members = await service.members(account.id);
    expect(members.map(({ phone, role }) => ({ phone, role }))).toEqual([
      { phone: '+256772000001', role: 'owner' },
      { phone: '+256772000002', role: 'member' },
    ]);
  });
});
