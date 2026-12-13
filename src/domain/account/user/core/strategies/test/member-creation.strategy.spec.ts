// @Transactional() is a no-op here: this spec is about what the strategy decides.
jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
}));

import { AccountNotFoundError } from '../../../../core/account.errors';
import { userTestKit } from '../../test/user-test-kit';
import { PhoneTakenError } from '../../user.errors';

describe('MemberCreationStrategy', () => {
  const joseph = { phone: '+256772000002', name: 'Joseph', password: 'joseph first pass' };

  it('creates the user as a member of an existing account', async () => {
    const kit = userTestKit();
    const { account } = await kit.seed('+256772000001', 'correct horse', 'Nakato Traders');

    const created = await kit.memberCreation.create(joseph, { accountId: account.id });

    expect(created.user.phone).toBe('+256772000002');
    expect(created.account).toEqual({ id: account.id, name: 'Nakato Traders', role: 'member' });
    expect(kit.links).toContainEqual(
      expect.objectContaining({ userId: created.user.id, accountId: account.id, role: 'member' }),
    );
  });

  it('refuses a phone number that already belongs to a user, even one in another account', async () => {
    const kit = userTestKit();
    const { account } = await kit.seed('+256772000001', 'correct horse', 'Nakato Traders');
    await kit.seed('+256772000002', 'another pass', 'Okello Hardware');

    await expect(
      kit.memberCreation.create(joseph, { accountId: account.id }),
    ).rejects.toBeInstanceOf(PhoneTakenError);
    expect(kit.links.filter((l) => l.accountId === account.id)).toHaveLength(1);
  });

  it('refuses an account that does not exist', async () => {
    const kit = userTestKit();
    await expect(
      kit.memberCreation.create(joseph, { accountId: 'account-gone' }),
    ).rejects.toBeInstanceOf(AccountNotFoundError);
  });
});
