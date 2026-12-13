import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ExpenseService } from '../../../../../domain/account/user/shop/expenses/core/expense.service';
import { ShopId } from '../shop-id.decorator';
import { ShopGuard } from '../shop.guard';
import { RecordExpenseDto } from './dto/record-expense.dto';
import { ResponseMessage } from '../../../../response-message.decorator';

@ApiTags('expenses')
@ApiSecurity({ bearer: [], 'x-shop': [] })
@UseGuards(ShopGuard)
@Controller('expenses')
export class ExpenseController {
  constructor(private readonly expenseService: ExpenseService) {}

  @Post()
  @ResponseMessage('Expense recorded')
  record(@Body() dto: RecordExpenseDto, @ShopId() shopId: string) {
    return this.expenseService.record(shopId, dto.description, dto.amount);
  }

  @Get()
  list(@ShopId() shopId: string) {
    return this.expenseService.list(shopId);
  }
}
