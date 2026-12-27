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
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';

import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import {
  RequireEventPermissions,
  RequireEventResource,
} from '../authorization/event-permission.decorator';
import { EventPermission } from '../authorization/event-permissions';

import { CreateJudgeScorecardDto } from './dto/create-judge-scorecard.dto';
import { SubmitJudgeScorecardDto } from './dto/submit-judge-scorecard.dto';
import { UpdateJudgeCriterionScoreDto } from './dto/update-judge-criterion-score.dto';
import { JudgeScorecardService } from './judge-scorecard.service';

type RequestWithUser = Request & {
  user: AuthenticatedUser;
};

@ApiTags('Judge Scorecards')
@ApiBearerAuth('Bearer')
@Controller()
export class JudgeScorecardController {
  constructor(private readonly service: JudgeScorecardService) {}

  @Post('rounds/:roundId/scorecards')
  @RequireEventPermissions(EventPermission.SCORECARD_SUBMIT)
  @RequireEventResource('roundId')
  @ApiOperation({
    summary: 'Criar o próprio scorecard para um round',
    description:
      'Cria scorecard para o juiz autenticado. A atribuição do juiz é determinada pelo JWT e pelo painel configurado para a batalha.',
  })
  @ApiParam({
    name: 'roundId',
    description: 'ID do round em andamento',
    example: 'be58a377-e6c7-489d-8d98-a80ff906ed7b',
  })
  @ApiCreatedResponse({
    description: 'Scorecard criado com sucesso.',
  })
  @ApiBadRequestResponse({
    description: 'Dados inválidos, notas incompletas ou fora da escala.',
  })
  @ApiConflictResponse({
    description:
      'Batalha/round fora do estado necessário ou scorecard já existente.',
  })
  @ApiForbiddenResponse({
    description:
      'Usuário autenticado não pertence ao painel configurado para a batalha.',
  })
  @ApiNotFoundResponse({
    description: 'Round ou configuração de julgamento não encontrada.',
  })
  create(
    @Param('roundId', new ParseUUIDPipe()) roundId: string,
    @Req() request: RequestWithUser,
    @Body() dto: CreateJudgeScorecardDto,
  ) {
    return this.service.createForRound(roundId, request.user.id, dto);
  }

  @Get('rounds/:roundId/scorecards')
  @RequireEventPermissions(EventPermission.SCORECARD_READ)
  @RequireEventResource('roundId')
  @ApiOperation({
    summary: 'Listar os próprios scorecards de um round',
  })
  @ApiParam({
    name: 'roundId',
    description: 'ID do round',
    example: 'be58a377-e6c7-489d-8d98-a80ff906ed7b',
  })
  @ApiOkResponse({
    description: 'Scorecards próprios do round retornados com sucesso.',
  })
  @ApiForbiddenResponse({
    description:
      'Usuário autenticado não pertence ao painel configurado para a batalha.',
  })
  @ApiNotFoundResponse({
    description: 'Round não encontrado.',
  })
  findByRound(
    @Param('roundId', new ParseUUIDPipe()) roundId: string,
    @Req() request: RequestWithUser,
  ) {
    return this.service.findByRound(roundId, request.user.id);
  }

  @Get('scorecards/:scorecardId')
  @RequireEventPermissions(EventPermission.SCORECARD_READ)
  @RequireEventResource('scorecardId')
  @ApiOperation({
    summary: 'Buscar o próprio scorecard por ID',
    description:
      'Retorna scorecard, juiz, round, configuração TRIAD e notas por competidor e critério.',
  })
  @ApiParam({
    name: 'scorecardId',
    description: 'ID do scorecard',
    example: '35096d7f-a79d-4c77-a365-4c7ebece2940',
  })
  @ApiOkResponse({
    description: 'Scorecard encontrado com sucesso.',
  })
  @ApiForbiddenResponse({
    description: 'Usuário não possui permissão para acessar este scorecard.',
  })
  @ApiNotFoundResponse({
    description: 'Scorecard não encontrado ou inativo.',
  })
  findOne(
    @Param('scorecardId', new ParseUUIDPipe()) scorecardId: string,
    @Req() request: RequestWithUser,
  ) {
    return this.service.findOne(scorecardId, request.user.id);
  }

  @Patch('scorecards/:scorecardId/criterion-scores/:criterionScoreId')
  @RequireEventPermissions(EventPermission.SCORECARD_SUBMIT)
  @RequireEventResource('scorecardId')
  @ApiOperation({
    summary: 'Atualizar nota do próprio scorecard',
    description:
      'Atualiza uma nota enquanto o scorecard do juiz autenticado estiver em DRAFT.',
  })
  @ApiParam({
    name: 'scorecardId',
    description: 'ID do scorecard em rascunho',
    example: '35096d7f-a79d-4c77-a365-4c7ebece2940',
  })
  @ApiParam({
    name: 'criterionScoreId',
    description: 'ID da nota por competidor e critério',
    example: 'c9897229-da1d-4644-9af2-de242bd765ca',
  })
  @ApiOkResponse({
    description: 'Nota atualizada com sucesso.',
  })
  @ApiBadRequestResponse({
    description: 'Nota inválida ou fora da escala do critério.',
  })
  @ApiConflictResponse({
    description: 'O scorecard já foi submetido e não pode ser alterado.',
  })
  @ApiForbiddenResponse({
    description: 'Usuário não possui permissão para alterar este scorecard.',
  })
  @ApiNotFoundResponse({
    description: 'Scorecard ou nota não encontrada.',
  })
  updateCriterionScore(
    @Param('scorecardId', new ParseUUIDPipe()) scorecardId: string,
    @Param('criterionScoreId', new ParseUUIDPipe()) criterionScoreId: string,
    @Req() request: RequestWithUser,
    @Body() dto: UpdateJudgeCriterionScoreDto,
  ) {
    return this.service.updateCriterionScore(
      scorecardId,
      criterionScoreId,
      request.user.id,
      dto,
    );
  }

  @Post('scorecards/:scorecardId/submit')
  @RequireEventPermissions(EventPermission.SCORECARD_SUBMIT)
  @RequireEventResource('scorecardId')
  @ApiOperation({
    summary: 'Submeter o próprio scorecard',
    description:
      'Valida as avaliações técnicas, registra o voto comparativo RED ou BLUE e altera o status de DRAFT para SUBMITTED.',
  })
  @ApiParam({
    name: 'scorecardId',
    description: 'ID do scorecard em rascunho',
    example: '35096d7f-a79d-4c77-a365-4c7ebece2940',
  })
  @ApiOkResponse({
    description:
      'Scorecard submetido com sucesso, incluindo o voto comparativo.',
  })
  @ApiBadRequestResponse({
    description: 'Scorecard incompleto, voto inválido ou dados inconsistentes.',
  })
  @ApiConflictResponse({
    description: 'Scorecard já foi submetido.',
  })
  @ApiForbiddenResponse({
    description: 'Usuário não possui permissão para submeter este scorecard.',
  })
  @ApiNotFoundResponse({
    description: 'Scorecard não encontrado ou inativo.',
  })
  submit(
    @Param('scorecardId', new ParseUUIDPipe()) scorecardId: string,
    @Req() request: RequestWithUser,
    @Body() dto: SubmitJudgeScorecardDto,
  ) {
    return this.service.submit(scorecardId, request.user.id, dto);
  }
}
