import { IsString, IsOptional, IsDateString, IsBoolean, IsNotEmpty, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEventDto {
  @ApiProperty({ example: 'ארוחת ערב משפחתית' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ example: 'פגישה משפחתית חשובה' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '2024-12-25T19:00:00Z' })
  @IsDateString()
  startsAt: string;

  @ApiProperty({ example: '2024-12-25T21:00:00Z' })
  @IsDateString()
  endsAt: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isAllDay?: boolean;

  @ApiPropertyOptional({ example: 'Asia/Jerusalem' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({ example: 'בית' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ example: 'משפחה' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    example: 60,
    enum: [15, 60, 1440],
    nullable: true,
    description: 'Minutes before the event to remind the family; null disables the reminder.',
  })
  @IsOptional()
  @IsIn([15, 60, 1440], { message: 'תזכורת יכולה להיות 15 דקות, שעה או יום לפני האירוע' })
  reminderMinutes?: number | null;
}
