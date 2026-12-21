import { Module } from '@nestjs/common';
import { TasksModule } from '../tasks/tasks.module';
import { ShoppingModule } from '../shopping/shopping.module';
import { CalendarModule } from '../calendar/calendar.module';
import { BudgetModule } from '../budget/budget.module';
import { BabyModule } from '../baby/baby.module';
import { FamiliesModule } from '../families/families.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SettingsModule } from '../settings/settings.module';
import { AgentController } from './agent.controller';
import { ApiTokensService } from './api-tokens.service';
import { McpService } from './mcp.service';

@Module({
  imports: [
    TasksModule, ShoppingModule, CalendarModule, BudgetModule,
    BabyModule, FamiliesModule, NotificationsModule, SettingsModule,
  ],
  controllers: [AgentController],
  providers: [ApiTokensService, McpService],
})
export class AgentModule {}
