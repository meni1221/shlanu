import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';
import { MailModule } from '../../mail/mail.module';
import { CalendarModule } from '../calendar/calendar.module';

@Module({
  // CalendarModule so sign-up with Google can connect the calendar from the
  // same consent screen instead of a separate step later.
  imports: [MailModule, CalendarModule],
  controllers: [AuthController],
  providers: [AuthService, PasswordResetService],
  exports: [AuthService],
})
export class AuthModule {}
