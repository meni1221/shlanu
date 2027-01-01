import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './env';
import { DatabaseModule } from './database/database.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { FamiliesModule } from './modules/families/families.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { BabyModule } from './modules/baby/baby.module';
import { CaregiverModule } from './modules/caregiver/caregiver.module';
import { BudgetModule } from './modules/budget/budget.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PushModule } from './modules/push/push.module';
import { DigestModule } from './modules/digest/digest.module';
import { SettingsModule } from './modules/settings/settings.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { ShoppingModule } from './modules/shopping/shopping.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { ErrorsModule } from './modules/errors/errors.module';
import { AgentModule } from './modules/agent/agent.module';
import { OAuthModule } from './modules/oauth/oauth.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      validate: validateEnv,
    }),
    DatabaseModule,
    RealtimeModule,
    HealthModule,
    AuthModule,
    FamiliesModule,
    TasksModule,
    CalendarModule,
    BabyModule,
    CaregiverModule,
    BudgetModule,
    PushModule,
    NotificationsModule,
    DigestModule,
    SettingsModule,
    DashboardModule,
    ShoppingModule,
    AnalyticsModule,
    ErrorsModule,
    AgentModule,
    OAuthModule,
  ],
})
export class AppModule {}
