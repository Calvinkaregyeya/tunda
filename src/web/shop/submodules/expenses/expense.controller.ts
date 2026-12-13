import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ExpenseService } from '../../../../domain/shop/submodules/expenses/expense.service';
import { ShopId } from '../../shop-id.decorator';
import { ShopGuard } from '../../shop.guard';
import { RecordExpenseDto } from './dto/record-expense.dto';

@ApiTags('expenses')
@ApiSecurity('x-shop')
@UseGuards(ShopGuard)
@Controller('expenses')
export class ExpenseController {
  constructor(private readonly expenseService: ExpenseService) {}

  @Post()
  record(@Body() dto: RecordExpenseDto, @ShopId() shopId: string) {
    return this.expenseService.record(shopId, dto.description, dto.amount);
  }

  @Get()
  list(@ShopId() shopId: string) {
    return this.expenseService.list(shopId);
  }
}
