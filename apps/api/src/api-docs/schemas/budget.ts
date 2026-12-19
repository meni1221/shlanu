// Budget, expense and summary shapes.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SCHEMA_DESCRIPTIONS, SCHEMA_ENUMS, SCHEMA_EXAMPLES } from '../constants';

export class BudgetDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.budgetId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  familyId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.budgetName })
  name: string;

  @ApiProperty({ example: 15000 })
  amount: number;

  @ApiProperty({ example: SCHEMA_EXAMPLES.currency })
  currency: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.budgetPeriods, example: SCHEMA_EXAMPLES.budgetPeriod })
  period: string;

  @ApiPropertyOptional({
    example: null,
    nullable: true,
    description: SCHEMA_DESCRIPTIONS.budgetMember,
  })
  memberUserId?: string | null;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  createdAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  updatedAt: string;
}

export class BudgetCycleDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.cycleStart, description: SCHEMA_DESCRIPTIONS.cycleStart })
  start: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.cycleEnd, description: SCHEMA_DESCRIPTIONS.cycleEnd })
  end: string;

  @ApiProperty({
    example: SCHEMA_EXAMPLES.cycleStart,
    description: SCHEMA_DESCRIPTIONS.cycleConfiguredStart,
  })
  configuredStart: string;

  @ApiProperty({ example: 10, description: SCHEMA_DESCRIPTIONS.cycleStartDay })
  startDay: number;

  @ApiProperty({ example: false, description: SCHEMA_DESCRIPTIONS.cycleManuallyReset })
  isManuallyReset: boolean;
}

export class MemberExpenseDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.expenseId })
  id: string;

  @ApiProperty({ example: 1350 })
  amount: number;

  @ApiProperty({ example: SCHEMA_EXAMPLES.currency })
  currency: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.supermarketCategory })
  category: string;

  @ApiProperty({ required: false, example: SCHEMA_EXAMPLES.expenseDescription })
  description?: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.expenseAt })
  occurredAt: string;
}

export class PersonalBudgetSummaryDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.userId })
  userId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.memberName })
  displayName: string;

  @ApiProperty({ example: 1500, description: SCHEMA_DESCRIPTIONS.personalBudgetTotal })
  budgetTotal: number;

  @ApiProperty({ example: 620, description: SCHEMA_DESCRIPTIONS.personalSpent })
  spent: number;

  @ApiProperty({ example: 880 })
  remaining: number;

  @ApiProperty({
    type: [MemberExpenseDto],
    description: SCHEMA_DESCRIPTIONS.personalExpenses,
  })
  expenses: MemberExpenseDto[];
}

export class CategoryShareDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.foodCategory })
  category: string;

  @ApiProperty({ example: 1350 })
  amount: number;

  @ApiProperty({ example: 66.5, description: SCHEMA_DESCRIPTIONS.categorySharePercent })
  percent: number;
}

export class LastMonthSummaryDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.lastMonthStart })
  start: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.lastMonthEnd })
  end: string;

  @ApiProperty({ example: 2030 })
  total: number;

  @ApiProperty({ type: [CategoryShareDto] })
  categories: CategoryShareDto[];
}

export class BudgetSummaryDto {
  @ApiProperty({ example: 2030, description: SCHEMA_DESCRIPTIONS.summaryMonthlyExpenses })
  monthlyExpenses: number;

  @ApiProperty({ example: 15000, description: SCHEMA_DESCRIPTIONS.summaryBudgetTotal })
  budgetTotal: number;

  @ApiProperty({ example: 12970 })
  remaining: number;

  @ApiProperty({ type: [PersonalBudgetSummaryDto] })
  personalBudgets: PersonalBudgetSummaryDto[];

  @ApiProperty({ type: BudgetCycleDto })
  cycle: BudgetCycleDto;

  @ApiProperty({ type: LastMonthSummaryDto, description: SCHEMA_DESCRIPTIONS.summaryLastMonth })
  lastMonth: LastMonthSummaryDto;
}

export class ExpenseDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.expenseId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  familyId: string;

  @ApiProperty({ example: 1350 })
  amount: number;

  @ApiProperty({ example: SCHEMA_EXAMPLES.currency })
  currency: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.foodCategory })
  category: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.weeklyShopping })
  description?: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.expenseCreatedAt })
  occurredAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userId })
  createdByUserId: string;

  @ApiPropertyOptional({
    example: null,
    nullable: true,
    description: SCHEMA_DESCRIPTIONS.expenseSpender,
  })
  spentByUserId?: string | null;

  @ApiProperty({ example: SCHEMA_EXAMPLES.expenseCreatedAt })
  createdAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.expenseCreatedAt })
  updatedAt: string;
}
