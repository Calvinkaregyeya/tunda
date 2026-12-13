import { hashPassword, NO_USER_HASH, verifyPassword } from '../password';

describe('password hashing', () => {
  it('never stores the password itself, and salts every hash', async () => {
    const first = await hashPassword('correct horse');
    const second = await hashPassword('correct horse');

    expect(first).not.toContain('correct horse');
    expect(first).not.toBe(second);
  });

  it('accepts the right password and rejects a wrong one', async () => {
    const stored = await hashPassword('correct horse');

    await expect(verifyPassword('correct horse', stored)).resolves.toBe(true);
    await expect(verifyPassword('correct horsf', stored)).resolves.toBe(false);
  });

  it('rejects a malformed stored hash instead of throwing', async () => {
    await expect(verifyPassword('anything', 'not-a-hash')).resolves.toBe(false);
  });

  it('has a stand-in hash that matches no password', async () => {
    await expect(verifyPassword('', NO_USER_HASH)).resolves.toBe(false);
    await expect(verifyPassword('correct horse', NO_USER_HASH)).resolves.toBe(false);
  });
});
