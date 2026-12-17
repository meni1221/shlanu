import { IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateMemberRoleDto {
  @ApiProperty({ example: 'MEMBER', enum: ['OWNER', 'MEMBER'] })
  @IsIn(['OWNER', 'MEMBER'], { message: 'תפקיד לא תקין' })
  role: 'OWNER' | 'MEMBER';
}
