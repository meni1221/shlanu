// Task shape.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SCHEMA_ENUMS, SCHEMA_EXAMPLES } from '../constants';

export class TaskDto {
  @ApiProperty({ example: SCHEMA_EXAMPLES.taskId })
  id: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.familyId })
  familyId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.weeklyShopping })
  title: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.taskDescription })
  description?: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.taskStatuses, example: SCHEMA_EXAMPLES.taskStatus })
  status: string;

  @ApiProperty({ enum: SCHEMA_ENUMS.taskPriorities, example: SCHEMA_EXAMPLES.taskPriority })
  priority: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.home })
  category?: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.userId })
  assigneeUserId?: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.eveningAt })
  dueAt?: string;

  @ApiPropertyOptional({ example: SCHEMA_EXAMPLES.eveningAt })
  completedAt?: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.userId })
  createdByUserId: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  createdAt: string;

  @ApiProperty({ example: SCHEMA_EXAMPLES.createdAt })
  updatedAt: string;
}
