import { Module } from '@nestjs/common';
import { TasksModule } from '../tasks/tasks.module';
import { ShoppingModule } from '../shopping/shopping.module';
import { CalendarModule } from '../calendar/calendar.module';
import { BudgetModule } from '../budget/budget.module';
import { AgentController } from './agent.controller';
import { ApiTokensService } from './api-tokens.service';
import { McpService } from './mcp.service';

@Module({
  imports: [TasksModule, ShoppingModule, CalendarModule, BudgetModule],
  controllers: [AgentController],
  providers: [ApiTokensService, McpService],
})
export class AgentModule {}
