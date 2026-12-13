import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { jwtOptions } from '../../../../config/auth.options';
import { AuthService } from '../../../../domain/account/user/auth/auth.service';
import { UserModule } from '../user.module';
import { AuthController } from './auth.controller';

// Signing up, signing in, choosing an account, and access tokens. Auth sits
// under the user: it imports UserModule, and UserModule knows nothing about it.
// It exports AuthService for AuthGuard, which app.module.ts puts on every route.
@Module({
  imports: [UserModule, JwtModule.registerAsync({ useFactory: jwtOptions })],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
