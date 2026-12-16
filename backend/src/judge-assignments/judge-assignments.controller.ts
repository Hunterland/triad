import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RoleName } from '@prisma/client';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Roles } from '../auth/roles.decorator';
import {
  RequireEventPermissions,
  RequireEventResource,
} from '../authorization/event-permission.decorator';
import { EventPermission } from '../authorization/event-permissions';
import { CreateJudgeAssignmentDto } from './dto/create-judge-assignment.dto';
import { JudgeAssignmentResponseDto } from './dto/judge-assignment-response.dto';
import { JudgeAssignmentsService } from './judge-assignments.service';

interface AuthenticatedRequest {
  user: AuthenticatedUser;
}

@ApiTags('Judge Assignments')
@Controller('judge-assignments')
export class JudgeAssignmentsController {
  constructor(
    private readonly judgeAssignmentsService: JudgeAssignmentsService,
  ) {}

  @Post('category/:categoryId')
  @Roles(RoleName.ADMIN, RoleName.ORGANIZER)
  @RequireEventPermissions(EventPermission.JUDGE_ASSIGN)
  @RequireEventResource('categoryId')
  @ApiOperation({
    summary: 'Atribuir juiz a uma categoria',
    description:
      'Atribui um vínculo EventStaff com papel JUDGE a uma categoria do mesmo evento.',
  })
  @ApiParam({
    name: 'categoryId',
    description: 'ID da categoria',
    example: 'c80ca68b-77cd-4cad-8f05-ff431eb6b45b',
  })
  @ApiCreatedResponse({
    description: 'Juiz atribuído à categoria com sucesso.',
    type: JudgeAssignmentResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'O vínculo não possui papel JUDGE, o juiz está inativo ou pertence a outro evento.',
  })
  @ApiNotFoundResponse({
    description: 'Categoria ou vínculo de staff não encontrado/inativo.',
  })
  @ApiConflictResponse({
    description: 'Este juiz já possui atribuição ativa nesta categoria.',
  })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão para atribuir juízes neste evento.',
  })
  create(
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
    @Body() dto: CreateJudgeAssignmentDto,
  ): Promise<JudgeAssignmentResponseDto> {
    return this.judgeAssignmentsService.create(categoryId, dto);
  }

  @Get('category/:categoryId')
  @Roles(RoleName.ADMIN, RoleName.ORGANIZER, RoleName.JUDGE)
  @RequireEventPermissions(EventPermission.EVENT_READ)
  @RequireEventResource('categoryId')
  @ApiOperation({
    summary: 'Listar atribuições de juízes de uma categoria',
    description:
      'ADMIN visualiza todas as atribuições. ORGANIZER visualiza todas as atribuições do evento. JUDGE visualiza somente suas próprias atribuições.',
  })
  @ApiParam({
    name: 'categoryId',
    description: 'ID da categoria',
    example: 'c80ca68b-77cd-4cad-8f05-ff431eb6b45b',
  })
  @ApiOkResponse({
    description: 'Atribuições encontradas com sucesso.',
    type: [JudgeAssignmentResponseDto],
  })
  @ApiNotFoundResponse({
    description: 'Categoria não encontrada ou inativa.',
  })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão para consultar esta categoria.',
  })
  findByCategory(
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<JudgeAssignmentResponseDto[]> {
    return this.judgeAssignmentsService.findByCategory(
      categoryId,
      request.user,
    );
  }

  @Patch('category/:categoryId/:assignmentId/deactivate')
  @Roles(RoleName.ADMIN, RoleName.ORGANIZER)
  @RequireEventPermissions(EventPermission.JUDGE_ASSIGN)
  @RequireEventResource('assignmentId')
  @ApiOperation({
    summary: 'Desativar atribuição de juiz',
    description:
      'Realiza soft delete da atribuição ativa de um juiz em uma categoria.',
  })
  @ApiParam({
    name: 'categoryId',
    description: 'ID da categoria',
    example: 'c80ca68b-77cd-4cad-8f05-ff431eb6b45b',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID da atribuição de juiz',
    example: 'e0c35ce7-4b5b-412b-ac9c-407a195bffb4',
  })
  @ApiOkResponse({
    description: 'Atribuição de juiz desativada com sucesso.',
    type: JudgeAssignmentResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Parâmetros inválidos.',
  })
  @ApiNotFoundResponse({
    description:
      'Atribuição não encontrada, já inativa ou não pertence à categoria informada.',
  })
  @ApiForbiddenResponse({
    description:
      'Usuário sem permissão para desativar atribuições neste evento.',
  })
  deactivate(
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
    @Param('assignmentId', new ParseUUIDPipe()) assignmentId: string,
  ): Promise<JudgeAssignmentResponseDto> {
    return this.judgeAssignmentsService.deactivate(categoryId, assignmentId);
  }
}
