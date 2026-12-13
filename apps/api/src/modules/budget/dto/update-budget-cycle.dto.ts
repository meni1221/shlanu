import { IsInt, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateBudgetCycleDto {
  @ApiProperty({
    example: 10,
    minimum: 1,
    maximum: 28,
    description: 'היום בחודש שבו מתחיל מחזור התקציב (1–28).',
  })
  @IsInt({ message: 'יום האיפוס חייב להיות מספר שלם' })
  @Min(1, { message: 'יום האיפוס חייב להיות בין 1 ל-28' })
  @Max(28, { message: 'יום האיפוס חייב להיות בין 1 ל-28' })
  budgetStartDay: number;
}
