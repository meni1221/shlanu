import { Module } from '@nestjs/common';
import { CalendarController } from './calendar.controller';
import { CalendarService } from './calendar.service';
import { GoogleCalendarController } from './google-calendar.controller';
import { GoogleCalendarService } from './google-calendar.service';
import { RealtimeModule } from '../realtime/realtime.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RemindersController } from './reminders.controller';
import { RemindersService } from './reminders.service';

@Module({
  imports: [RealtimeModule, NotificationsModule],
  // The Google routes must register before CalendarController: its
  // `DELETE /calendar/:id` would otherwise swallow `DELETE /calendar/google`.
  controllers: [GoogleCalendarController, RemindersController, CalendarController],
  providers: [CalendarService, GoogleCalendarService, RemindersService],
  exports: [GoogleCalendarService, CalendarService],
})
export class CalendarModule {}
