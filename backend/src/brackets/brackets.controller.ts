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
import { Request } from 'express';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RoleName } from '@prisma/client';

import { Roles } from '../auth/roles.decorator';
import {
  RequireEventPermissions,
  RequireEventResource,
} from '../authorization/event-permission.decorator';
import { EventPermission } from '../authorization/event-permissions';

import { BracketsService } from './brackets.service';
import { BracketViewResponseDto } from './dto/bracket-view-response.dto';
import { ConfigureBattleJudgePanelDto } from './dto/configure-battle-judge-panel.dto';
import { CreateBracketDto } from './dto/create-bracket.dto';
import { CreateRoundsDto } from './dto/create-rounds.dto';
import { RoundResponseDto } from './dto/round-response.dto';
import { UpdateBattleStatusDto } from './dto/update-battle-status.dto';
import { UpdateRoundStatusDto } from './dto/update-round-status.dto';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('Brackets')
@ApiBearerAuth('Bearer')
@Controller('brackets')
export class BracketsController {
  constructor(private readonly bracketsService: BracketsService) {}

  @Post('generate')
  @Roles(RoleName.ADMIN, RoleName.ORGANIZER)
  @RequireEventPermissions(EventPermission.BRACKET_MANAGE)
  @RequireEventResource('categoryId')
  generate(@Body() dto: CreateBracketDto) {
    return this.bracketsService.generate(dto);
  }

  @Get('event/:eventId/category/:categoryId')
  @RequireEventPermissions(EventPermission.BRACKET_READ)
  @RequireEventResource('categoryId')
  @ApiOperation({
    summary: 'Visualizar chave por evento e categoria',
    description:
      'Retorna a chave ativa com evento, categoria e batalhas associadas.',
  })
  @ApiParam({
    name: 'eventId',
    description: 'ID do evento',
    example: 'ebf63b0c-e2d4-4178-a7b6-755b44584faa',
  })
  @ApiParam({
    name: 'categoryId',
    description: 'ID da categoria',
    example: '4a47b7d5-3945-4d60-9cb1-8e9b5b7e2df1',
  })
  @ApiOkResponse({
    description: 'Chave encontrada com sucesso.',
    type: BracketViewResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Parâmetros inválidos.',
  })
  @ApiNotFoundResponse({
    description: 'Nenhuma chave ativa encontrada para este evento e categoria.',
  })
  findByEventAndCategory(
    @Param('eventId', new ParseUUIDPipe()) eventId: string,
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
  ): Promise<BracketViewResponseDto> {
    return this.bracketsService.findByEventAndCategory(eventId, categoryId);
  }

  @Patch('battles/:battleId/judge-panel')
  @Roles(RoleName.ADMIN, RoleName.ORGANIZER)
  @RequireEventPermissions(EventPermission.BRACKET_MANAGE)
  @RequireEventResource('battleId')
  @ApiOperation({
    summary: 'Configurar painel de juízes de uma batalha',
    description:
      'Define o tamanho do painel (3, 5, 7 ou 9 juízes) e seleciona as atribuições de juízes da categoria. Só pode ser configurado enquanto a batalha estiver PENDING.',
  })
  @ApiParam({
    name: 'battleId',
    description: 'ID da batalha',
    example: 'a8254f95-3002-4875-ba9e-32b69a8e4390',
  })
  @ApiOkResponse({
    description: 'Painel de juízes configurado com sucesso.',
  })
  @ApiBadRequestResponse({
    description:
      'Quantidade inválida de juízes ou atribuições inválidas para a categoria.',
  })
  @ApiNotFoundResponse({
    description: 'Batalha não encontrada ou inativa.',
  })
  @ApiConflictResponse({
    description:
      'Batalha fora do status PENDING, scorecards existentes ou conflito de atualização.',
  })
  configureJudgePanel(
    @Param('battleId', new ParseUUIDPipe()) battleId: string,
    @Body() dto: ConfigureBattleJudgePanelDto,
  ) {
    return this.bracketsService.configureJudgePanel(battleId, dto);
  }

  @Get('battles/:battleId/judge-panel')
  @Roles(RoleName.ADMIN, RoleName.ORGANIZER, RoleName.JUDGE)
  @ApiOperation({
    summary: 'Consultar painel de juízes de uma batalha',
    description:
      'ADMIN e ORGANIZER autorizado podem consultar o painel. JUDGE só pode consultar o painel da batalha para a qual foi designado.',
  })
  @ApiParam({
    name: 'battleId',
    description: 'ID da batalha',
    example: 'a8254f95-3002-4875-ba9e-32b69a8e4390',
  })
  @ApiOkResponse({
    description: 'Painel de juízes consultado com sucesso.',
  })
  @ApiBadRequestResponse({
    description: 'ID da batalha inválido.',
  })
  @ApiNotFoundResponse({
    description: 'Batalha não encontrada ou inativa.',
  })
  findJudgePanel(
    @Param('battleId', new ParseUUIDPipe()) battleId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.bracketsService.findJudgePanel(battleId, req.user);
  }

  @Patch('battles/:battleId/status')
  @Roles(RoleName.ADMIN, RoleName.ORGANIZER)
  @RequireEventPermissions(EventPermission.BRACKET_MANAGE)
  @RequireEventResource('battleId')
  @ApiOperation({
    summary: 'Atualizar status de uma batalha',
    description:
      'Atualiza o status operacional da batalha. Transições permitidas: PENDING → ONGOING → FINISHED. Para iniciar, é obrigatório possuir dois competidores ativos e um painel de juízes completo e válido.',
  })
  @ApiParam({
    name: 'battleId',
    description: 'ID da batalha',
    example: 'a8254f95-3002-4875-ba9e-32b69a8e4390',
  })
  @ApiOkResponse({
    description: 'Status da batalha atualizado com sucesso.',
  })
  @ApiBadRequestResponse({
    description:
      'ID inválido, status inválido, transição não permitida ou pré-requisitos não atendidos.',
  })
  @ApiNotFoundResponse({
    description: 'Batalha não encontrada ou inativa.',
  })
  @ApiConflictResponse({
    description: 'Conflito de atualização simultânea.',
  })
  updateBattleStatus(
    @Param('battleId', new ParseUUIDPipe()) battleId: string,
    @Body() dto: UpdateBattleStatusDto,
  ) {
    return this.bracketsService.updateBattleStatus(battleId, dto.status);
  }

  @Post('battles/:battleId/rounds')
  @Roles(RoleName.ADMIN, RoleName.ORGANIZER)
  @RequireEventPermissions(EventPermission.BRACKET_MANAGE)
  @RequireEventResource('battleId')
  @ApiOperation({
    summary: 'Configurar quantidade total de rounds de uma batalha',
    description:
      'Define a quantidade total de rounds (1, 3, 5 ou 7). Preserva rounds existentes e cria somente os faltantes. Só permite configuração enquanto a batalha estiver PENDING e os rounds existentes estiverem PENDING e ativos.',
  })
  @ApiParam({
    name: 'battleId',
    description: 'ID da batalha',
    example: 'a8254f95-3002-4875-ba9e-32b69a8e4390',
  })
  @ApiCreatedResponse({
    description: 'Configuração de rounds concluída com sucesso.',
    type: [RoundResponseDto],
  })
  @ApiBadRequestResponse({
    description:
      'ID inválido, quantidade inválida ou batalha fora do status PENDING.',
  })
  @ApiNotFoundResponse({
    description: 'Batalha não encontrada ou inativa.',
  })
  @ApiConflictResponse({
    description:
      'Quantidade solicitada inferior à já cadastrada ou existência de rounds em estado incompatível.',
  })
  createRounds(
    @Param('battleId', new ParseUUIDPipe()) battleId: string,
    @Body() dto: CreateRoundsDto,
  ): Promise<RoundResponseDto[]> {
    return this.bracketsService.createRounds(battleId, dto.quantity);
  }

  @Get('battles/:battleId/rounds')
  @Roles(
    RoleName.ADMIN,
    RoleName.ORGANIZER,
    RoleName.JUDGE,
    RoleName.STAFF,
    RoleName.ATHLETE,
  )
  @RequireEventPermissions(EventPermission.BRACKET_READ)
  @RequireEventResource('battleId')
  @ApiOperation({
    summary: 'Listar rounds de uma batalha',
    description: 'Retorna os rounds ativos de uma batalha em ordem crescente.',
  })
  @ApiParam({
    name: 'battleId',
    description: 'ID da batalha',
    example: 'a8254f95-3002-4875-ba9e-32b69a8e4390',
  })
  @ApiOkResponse({
    description: 'Rounds encontrados com sucesso.',
    type: [RoundResponseDto],
  })
  @ApiBadRequestResponse({
    description: 'ID da batalha inválido.',
  })
  @ApiNotFoundResponse({
    description: 'Batalha não encontrada ou inativa.',
  })
  findRoundsByBattle(
    @Param('battleId', new ParseUUIDPipe()) battleId: string,
  ): Promise<RoundResponseDto[]> {
    return this.bracketsService.findRoundsByBattle(battleId);
  }

  @Patch('rounds/:roundId/status')
  @Roles(RoleName.ADMIN, RoleName.ORGANIZER)
  @RequireEventPermissions(EventPermission.BRACKET_MANAGE)
  @RequireEventResource('roundId')
  @ApiOperation({
    summary: 'Atualizar status de um round',
    description:
      'Atualiza o status operacional do round. Transições permitidas: PENDING → ONGOING → FINISHED. O round só pode iniciar se a batalha estiver ONGOING e, para rounds posteriores, se o anterior estiver FINISHED.',
  })
  @ApiParam({
    name: 'roundId',
    description: 'ID do round',
    example: 'be58a377-e6c7-489d-8d98-a80ff906ed7b',
  })
  @ApiOkResponse({
    description: 'Status do round atualizado com sucesso.',
    type: RoundResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'ID inválido, status inválido, transição não permitida ou pré-requisito operacional não atendido.',
  })
  @ApiNotFoundResponse({
    description: 'Round não encontrado ou inativo.',
  })
  updateRoundStatus(
    @Param('roundId', new ParseUUIDPipe()) roundId: string,
    @Body() dto: UpdateRoundStatusDto,
  ): Promise<RoundResponseDto> {
    return this.bracketsService.updateRoundStatus(roundId, dto.status);
  }
}
