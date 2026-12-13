// @Transactional() is a no-op here: this spec is about what AuthService decides.
jest.mock('typeorm-transactional', () => ({
  Transactional: () => () => undefined,
}));

import { JwtService } from '@nestjs/jwt';
import { AccountNotFoundError } from '../../../core/account.errors';
import { userTestKit } from '../../core/test/user-test-kit';
import { UserAccountRepository } from '../../core/user-account.repo';
import { PhoneTakenError } from '../../core/user.errors';
import { UserRepository } from '../../core/user.repo';
import { InvalidCredentialsError, InvalidTokenError } from '../auth.errors';
import { AuthService } from '../auth.service';

describe('AuthService', () => {
  const jwtService = new JwtService({ secret: 'test-secret', signOptions: { expiresIn: '1h' } });
  const rose = {
    phone: '+256 772 000001',
    name: 'Rose',
    password: 'correct horse',
    accountName: 'Nakato Traders',
  };

  function setup() {
    const kit = userTestKit();
    const service = new AuthService(
      kit.userRepository as unknown as UserRepository,
      kit.userAccountRepository as unknown as UserAccountRepository,
      kit.ownerCreation,
      jwtService,
    );
    return { kit, service };
  }

  it('signs a user up as the owner of a new account, and gives a token for it', async () => {
    const { service } = setup();
    const result = await service.signUp(rose);

    expect(result.user).toEqual({
      id: 'user-1',
      phone: '+256772000001',
      name: 'Rose',
      createdAt: expect.any(Date),
    });
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(result.account).toEqual({ id: 'account-1', name: 'Nakato Traders', role: 'owner' });
    await expect(service.verifyToken(result.accessToken)).resolves.toEqual({
      id: 'user-1',
      phone: '+256772000001',
      accountId: 'account-1',
      accountRole: 'owner',
    });
  });

  it('refuses a second sign-up with the same phone number', async () => {
    const { service } = setup();
    await service.signUp(rose);

    await expect(
      service.signUp({ ...rose, phone: '+256772000001', accountName: 'Another' }),
    ).rejects.toBeInstanceOf(PhoneTakenError);
  });

  it('signs in with a token for no account yet, and lists the accounts to choose from', async () => {
    const { service } = setup();
    await service.signUp(rose);

    const result = await service.login('+256772000001', 'correct horse');

    expect(result.accounts).toEqual([{ id: 'account-1', name: 'Nakato Traders', role: 'owner' }]);
    await expect(service.verifyToken(result.accessToken)).resolves.toEqual({
      id: 'user-1',
      phone: '+256772000001',
      accountId: null,
      accountRole: null,
    });
  });

  it('gives the same error for a wrong password, an unknown phone and a malformed one', async () => {
    const { service } = setup();
    await service.signUp(rose);

    for (const [phone, password] of [
      ['+256772000001', 'wrong password'],
      ['+256772999999', 'correct horse'],
      ['not a phone', 'correct horse'],
    ]) {
      await expect(service.login(phone, password)).rejects.toBeInstanceOf(InvalidCredentialsError);
    }
  });

  it("issues a token for one of the caller's accounts, and 404s any other", async () => {
    const { kit, service } = setup();
    const { accessToken } = await service.signUp(rose);
    const caller = await service.verifyToken(accessToken);
    const other = await kit.seed('+256772000002', 'another pass', 'Okello Hardware');

    const chosen = await service.selectAccount(caller, 'account-1');
    await expect(service.verifyToken(chosen.accessToken)).resolves.toMatchObject({
      accountId: 'account-1',
      accountRole: 'owner',
    });
    await expect(service.selectAccount(caller, other.account.id)).rejects.toBeInstanceOf(
      AccountNotFoundError,
    );
  });

  it('rejects a token signed with another secret, or no token at all', async () => {
    const { service } = setup();
    const forged = await new JwtService({ secret: 'someone-else' }).signAsync({
      sub: 'user-1',
      phone: '+256772000001',
    });

    await expect(service.verifyToken(forged)).rejects.toBeInstanceOf(InvalidTokenError);
    await expect(service.verifyToken('not.a.token')).rejects.toBeInstanceOf(InvalidTokenError);
  });

  it('treats a token for a deleted user as invalid', async () => {
    const { service } = setup();
    await expect(service.me('user-gone')).rejects.toBeInstanceOf(InvalidTokenError);
  });
});
