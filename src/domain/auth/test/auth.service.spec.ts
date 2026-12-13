import { JwtService } from '@nestjs/jwt';
import { UserModel } from '../../../model';
import { EmailTakenError, InvalidCredentialsError, InvalidTokenError } from '../auth.errors';
import { AuthService } from '../auth.service';
import { hashPassword } from '../password';
import { NewUser, UserRepository } from '../user.repo';

describe('AuthService', () => {
  const jwtService = new JwtService({ secret: 'test-secret', signOptions: { expiresIn: '1h' } });

  // An in-memory stand-in for the users table.
  function setup() {
    const users: UserModel[] = [];
    const userRepository = {
      findByEmail: jest.fn(async (email: string) => users.find((u) => u.email === email) ?? null),
      findByEmailWithPassword: jest.fn(
        async (email: string) => users.find((u) => u.email === email) ?? null,
      ),
      findById: jest.fn(async (id: string) => users.find((u) => u.id === id) ?? null),
      create: jest.fn(async (user: NewUser) => {
        const saved = Object.assign(new UserModel(), {
          ...user,
          id: `user-${users.length + 1}`,
          createdAt: new Date(),
        });
        users.push(saved);
        return saved;
      }),
    };
    const service = new AuthService(userRepository as unknown as UserRepository, jwtService);
    return { service, users, userRepository };
  }

  it('registers a user with a lower-cased email and a hashed password', async () => {
    const { service, users } = setup();
    const result = await service.register('  Rose@Example.com ', 'Rose', 'correct horse');

    expect(users[0].email).toBe('rose@example.com');
    expect(users[0].passwordHash).toMatch(/^scrypt\$/);
    expect(result.user).toEqual({
      id: 'user-1',
      email: 'rose@example.com',
      name: 'Rose',
      createdAt: users[0].createdAt,
    });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('gives back an access token for the new user', async () => {
    const { service } = setup();
    const { accessToken } = await service.register('rose@example.com', 'Rose', 'correct horse');

    await expect(service.verifyToken(accessToken)).resolves.toEqual({
      id: 'user-1',
      email: 'rose@example.com',
    });
  });

  it('refuses a second account for the same email, whatever its case', async () => {
    const { service } = setup();
    await service.register('rose@example.com', 'Rose', 'correct horse');

    await expect(
      service.register('ROSE@example.com', 'Rose again', 'another password'),
    ).rejects.toBeInstanceOf(EmailTakenError);
  });

  it('signs in with the right password', async () => {
    const { service, users } = setup();
    users.push(
      Object.assign(new UserModel(), {
        id: 'user-9',
        email: 'rose@example.com',
        name: 'Rose',
        passwordHash: await hashPassword('correct horse'),
        createdAt: new Date(),
      }),
    );

    const result = await service.login('Rose@example.com', 'correct horse');
    expect(result.user.id).toBe('user-9');
    await expect(service.verifyToken(result.accessToken)).resolves.toMatchObject({ id: 'user-9' });
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    const { service } = setup();
    await service.register('rose@example.com', 'Rose', 'correct horse');

    await expect(service.login('rose@example.com', 'wrong password')).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    await expect(service.login('nobody@example.com', 'correct horse')).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
  });

  it('rejects a token signed with another secret, or no token at all', async () => {
    const { service } = setup();
    const forged = await new JwtService({ secret: 'someone-else' }).signAsync({
      sub: 'user-1',
      email: 'rose@example.com',
    });

    await expect(service.verifyToken(forged)).rejects.toBeInstanceOf(InvalidTokenError);
    await expect(service.verifyToken('not.a.token')).rejects.toBeInstanceOf(InvalidTokenError);
  });

  it('treats a token for a deleted user as invalid', async () => {
    const { service } = setup();
    await expect(service.me('user-gone')).rejects.toBeInstanceOf(InvalidTokenError);
  });
});
