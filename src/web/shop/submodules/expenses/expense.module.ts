import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExpenseRepository } from '../../../../domain/shop/submodules/expenses/expense.repo';
import { ExpenseService } from '../../../../domain/shop/submodules/expenses/expense.service';
import { ExpenseModel } from '../../../../model';
import { ShopModule } from '../../shop.module';
import { ExpenseController } from './expense.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ExpenseModel]), ShopModule],
  controllers: [ExpenseController],
  providers: [ExpenseRepository, ExpenseService],
})
export class ExpenseModule {}
