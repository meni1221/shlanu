import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UnauthorizedException,
  HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiParam } from '@nestjs/swagger';
import { TasksService } from './tasks.service';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import {
  ApiCreatedData,
  ApiData,
  ApiList,
  ApiNotFound,
  ApiPagination,
  ApiSessionAuth,
  ApiStandardErrors,
  ApiSuccess,
  TaskDto,
} from '../../api-docs';
import { BulkDeleteTasksDto, CreateTaskDto, ListTasksQueryDto, UpdateTaskDto } from './dto/index';

@ApiTags('tasks')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @ApiOperation({
    summary: 'List tasks for current family',
    description:
      'Newest first. `status=open` excludes completed tasks, `status=completed` keeps only those.',
  })
  @ApiPagination()
  @ApiList(TaskDto)
  async getTasks(@Query() query: ListTasksQueryDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.tasksService.getFamilyTasks(user.familyId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one task' })
  @ApiParam({ name: 'id', type: String })
  @ApiData(TaskDto)
  @ApiNotFound('task')
  async getTask(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.tasksService.getTask(user.familyId, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new task' })
  @ApiBody({ type: CreateTaskDto })
  @ApiCreatedData(TaskDto)
  async createTask(@Body() body: CreateTaskDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.tasksService.createTask(user.familyId, user.id, body);
  }

  @Post('bulk-delete')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Delete several tasks at once',
    description: 'Only tasks of the current family are removed; other ids match nothing.',
  })
  @ApiBody({ type: BulkDeleteTasksDto })
  @ApiSuccess('The selected tasks were deleted.')
  async bulkDeleteTasks(@Body() body: BulkDeleteTasksDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.tasksService.bulkDeleteTasks(user.familyId, body);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a task' })
  @ApiParam({ name: 'id', type: String })
  @ApiBody({ type: UpdateTaskDto })
  @ApiData(TaskDto)
  @ApiNotFound('task')
  async updateTask(
    @Param('id') id: string,
    @Body() body: UpdateTaskDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.tasksService.updateTask(user.familyId, user.id, id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a task' })
  @ApiParam({ name: 'id', type: String })
  @ApiSuccess('The task was deleted.')
  @ApiNotFound('task')
  async deleteTask(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.tasksService.deleteTask(user.familyId, id);
  }
}
