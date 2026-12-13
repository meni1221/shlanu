import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BudgetController } from './budget.controller';
import { BudgetService } from './budget.service';
import { Budget, BudgetSchema } from '../../database/models/budget.model';
import { Expense, ExpenseSchema } from '../../database/models/expense.model';
import { Family, FamilySchema } from '../../database/models/family.model';
import {
  FamilyMembership,
  FamilyMembershipSchema,
} from '../../database/models/family-membership.model';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Budget.name, schema: BudgetSchema },
      { name: Expense.name, schema: ExpenseSchema },
      { name: Family.name, schema: FamilySchema },
      { name: FamilyMembership.name, schema: FamilyMembershipSchema },
    ]),
    RealtimeModule,
  ],
  controllers: [BudgetController],
  providers: [BudgetService],
})
export class BudgetModule {}
