import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiParam } from '@nestjs/swagger';
import { BudgetService } from './budget.service';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import {
  ApiCreatedData,
  ApiData,
  ApiList,
  ApiNotFound,
  ApiPagination,
  ApiRawList,
  ApiSessionAuth,
  ApiStandardErrors,
  ApiSuccess,
  BudgetDto,
  BudgetSummaryDto,
  ExpenseDto,
} from '../../api-docs';
import { PageQueryDto } from '../../pagination/pagination';
import {
  CreateBudgetDto,
  UpdateBudgetDto,
  CreateExpenseDto,
  UpdateExpenseDto,
} from './dto/index';

@ApiTags('budget')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/budget')
export class BudgetController {
  constructor(private readonly budgetService: BudgetService) {}

  @Get()
  @ApiOperation({ summary: 'List budgets' })
  @ApiRawList(BudgetDto)
  async getBudgets(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.getBudgets(user.familyId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a budget' })
  @ApiBody({ type: CreateBudgetDto })
  @ApiCreatedData(BudgetDto)
  async createBudget(@Body() body: CreateBudgetDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.createBudget(user.familyId, body);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Monthly totals for the budget page' })
  @ApiData(BudgetSummaryDto)
  async getSummary(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.getSummary(user.familyId);
  }

  @Get('expenses')
  @ApiOperation({ summary: 'List expenses' })
  @ApiPagination()
  @ApiList(ExpenseDto)
  async getExpenses(@Query() query: PageQueryDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.getExpenses(user.familyId, query);
  }

  @Post('expenses')
  @ApiOperation({ summary: 'Create an expense' })
  @ApiBody({ type: CreateExpenseDto })
  @ApiCreatedData(ExpenseDto)
  async createExpense(@Body() body: CreateExpenseDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.createExpense(user.familyId, user.id, body);
  }

  @Patch('expenses/:id')
  @ApiOperation({ summary: 'Update an expense' })
  @ApiParam({ name: 'id', type: String })
  @ApiBody({ type: UpdateExpenseDto })
  @ApiData(ExpenseDto)
  @ApiNotFound('expense')
  async updateExpense(
    @Param('id') id: string,
    @Body() body: UpdateExpenseDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.updateExpense(user.familyId, id, body);
  }

  @Delete('expenses/:id')
  @ApiOperation({ summary: 'Delete an expense' })
  @ApiParam({ name: 'id', type: String })
  @ApiSuccess('The expense was deleted.')
  @ApiNotFound('expense')
  async deleteExpense(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.deleteExpense(user.familyId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a budget' })
  @ApiParam({ name: 'id', type: String })
  @ApiBody({ type: UpdateBudgetDto })
  @ApiData(BudgetDto)
  @ApiNotFound('budget')
  async updateBudget(
    @Param('id') id: string,
    @Body() body: UpdateBudgetDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.updateBudget(user.familyId, id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a budget' })
  @ApiParam({ name: 'id', type: String })
  @ApiSuccess('The budget was deleted.')
  @ApiNotFound('budget')
  async deleteBudget(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.deleteBudget(user.familyId, id);
  }
}
