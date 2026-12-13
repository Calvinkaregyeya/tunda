import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { jwtOptions } from '../../config/auth.options';
import { AuthService } from '../../domain/auth/auth.service';
import { UserRepository } from '../../domain/auth/user.repo';
import { UserModel } from '../../model';
import { AuthController } from './auth.controller';

// Accounts and access tokens. It imports no other Tunda module: users come
// before shops. It exports AuthService for AuthGuard (registered for every
// route in app.module.ts) and UserRepository for the shop, whose owners are users.
@Module({
  imports: [
    TypeOrmModule.forFeature([UserModel]),
    JwtModule.registerAsync({ useFactory: jwtOptions }),
  ],
  controllers: [AuthController],
  providers: [UserRepository, AuthService],
  exports: [AuthService, UserRepository],
})
export class AuthModule {}
