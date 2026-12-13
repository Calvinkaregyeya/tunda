// @Transactional() is a no-op here: this spec is about what the strategy decides.
jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
}));

import { verifyPassword } from '../../password';
import { userTestKit } from '../../test/user-test-kit';
import { InvalidPhoneError, PhoneTakenError } from '../../user.errors';

describe('OwnerCreationStrategy', () => {
  const rose = { phone: '+256 772 000-001', name: ' Rose ', password: 'correct horse' };

  it('creates the user, a new account, and makes them its owner', async () => {
    const kit = userTestKit();
    const { user, account } = await kit.ownerCreation.create(rose, { accountName: ' Nakato Traders ' });

    expect(user).toMatchObject({ phone: '+256772000001', name: 'Rose' });
    expect(await verifyPassword('correct horse', user.passwordHash)).toBe(true);
    expect(account).toEqual({ id: 'account-1', name: 'Nakato Traders', role: 'owner' });
    expect(kit.links).toEqual([
      expect.objectContaining({ userId: user.id, accountId: 'account-1', role: 'owner' }),
    ]);
  });

  it('refuses a phone number that is taken, however it is written, before opening an account', async () => {
    const kit = userTestKit();
    await kit.ownerCreation.create(rose, { accountName: 'Nakato Traders' });

    await expect(
      kit.ownerCreation.create({ ...rose, phone: '+256772000001' }, { accountName: 'Second' }),
    ).rejects.toBeInstanceOf(PhoneTakenError);
    expect(kit.accounts).toHaveLength(1);
  });

  it('refuses a phone number that is not in international format', async () => {
    const kit = userTestKit();
    await expect(
      kit.ownerCreation.create({ ...rose, phone: '0772000001' }, { accountName: 'Nakato Traders' }),
    ).rejects.toBeInstanceOf(InvalidPhoneError);
    expect(kit.users).toHaveLength(0);
  });
});
