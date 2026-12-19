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
  Res,
  Headers,
  HttpCode,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { ApiTags, ApiOperation, ApiBody, ApiHeader, ApiParam, ApiProduces, ApiResponse } from '@nestjs/swagger';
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
import { buildExpensesWorkbook } from '../../export';
import { isSchedulerRequestAuthorized } from '../digest/digest-secret';
import {
  CreateBudgetDto,
  UpdateBudgetDto,
  CreateExpenseDto,
  UpdateExpenseDto,
  UpdateBudgetCycleDto,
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

  @Post('monthly-summary/run')
  @HttpCode(StatusCodes.OK)
  @ApiOperation({
    summary: 'Send last month\'s expense summary (scheduler only)',
    description:
      'Called by the Cloudflare Worker cron every hour, not by a browser: on the 1st of the month at the digest hour (default 07:00 local) each member gets last month\'s spending by category, in percent, as a notification and a push. At most once per person; a month with no expenses sends nothing. Closed until DIGEST_SECRET is set, like the other scheduler routes.',
  })
  @ApiHeader({
    name: 'x-digest-secret',
    required: true,
    description: 'The shared secret from `DIGEST_SECRET`. The route is closed without it.',
  })
  async runMonthlySummary(@Headers('x-digest-secret') secret?: string) {
    if (!isSchedulerRequestAuthorized(secret)) {
      throw new ForbiddenException({
        error: { code: 'DIGEST_FORBIDDEN', message: 'מפתח התזמון שגוי' },
      });
    }
    return this.budgetService.runMonthlySummary();
  }

  @Get('summary')
  @ApiOperation({ summary: 'Monthly totals for the budget page' })
  @ApiData(BudgetSummaryDto)
  async getSummary(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.getSummary(user.familyId);
  }

  @Get('expenses/export')
  @ApiOperation({ summary: "Download the running cycle's expenses as an Excel workbook" })
  @ApiProduces('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  @ApiResponse({
    status: 200,
    description:
      'An .xlsx file in Hebrew: a summary, every expense of the current cycle and totals by category.',
  })
  async exportExpenses(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');

    const exported = await this.budgetService.getExpensesForExport(user.familyId);
    const workbook = await buildExpensesWorkbook(exported);
    const stamp = new Date().toISOString().slice(0, 10);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="shlanu-expenses-${stamp}.xlsx"`);
    res.setHeader('Content-Length', String(workbook.length));
    res.end(workbook);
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

  @Patch('cycle')
  @ApiOperation({ summary: 'Set the day of the month the budget cycle starts on' })
  @ApiBody({ type: UpdateBudgetCycleDto })
  @ApiData(BudgetSummaryDto, 'The summary recalculated for the new cycle.')
  @ApiResponse({
    status: 403,
    description: 'Only the family owner can move the budget cycle.',
  })
  async updateCycle(
    @Body() body: UpdateBudgetCycleDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.updateCycle(user.familyId, user.id, body.budgetStartDay);
  }

  @Post('cycle/reset')
  @HttpCode(StatusCodes.OK)
  @ApiOperation({ summary: 'Start the running budget cycle again from now' })
  @ApiData(BudgetSummaryDto, 'The summary after the reset.')
  @ApiResponse({
    status: 403,
    description: 'Only the family owner can reset the budget cycle.',
  })
  async resetCycle(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.resetCycle(user.familyId, user.id);
  }

  @Delete('cycle/reset')
  @ApiOperation({ summary: 'Undo a manual reset of the budget cycle' })
  @ApiData(BudgetSummaryDto, 'The summary recalculated for the configured cycle.')
  @ApiResponse({
    status: 403,
    description: 'Only the family owner can undo the reset.',
  })
  async clearCycleReset(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.budgetService.clearCycleReset(user.familyId, user.id);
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
