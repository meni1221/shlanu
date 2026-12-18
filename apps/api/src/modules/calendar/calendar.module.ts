import { Module } from '@nestjs/common';
import { CalendarController } from './calendar.controller';
import { CalendarService } from './calendar.service';
import { GoogleCalendarController } from './google-calendar.controller';
import { GoogleCalendarService } from './google-calendar.service';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [RealtimeModule],
  // The Google routes must register before CalendarController: its
  // `DELETE /calendar/:id` would otherwise swallow `DELETE /calendar/google`.
  controllers: [GoogleCalendarController, CalendarController],
  providers: [CalendarService, GoogleCalendarService],
  exports: [GoogleCalendarService],
})
export class CalendarModule {}
