import { JwtModuleOptions } from '@nestjs/jwt';

const DEV_SECRET = 'tunda-dev-secret';

// Access tokens are signed with JWT_SECRET. Outside production a fixed
// development secret is used if none is set; in production the app refuses to
// start without one.
export function jwtOptions(): JwtModuleOptions {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  return {
    secret: secret || DEV_SECRET,
    signOptions: { expiresIn: '1d' },
  };
}
