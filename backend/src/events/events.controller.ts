import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Event, RoleName } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { EventPermission } from '../authorization/event-permissions';
import { RequireEventPermissions } from '../authorization/event-permission.decorator';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventsService } from './events.service';

interface AuthenticatedRequest {
  user: {
    id: string;
    email: string;
    roles: string[];
  };
}

/**
 * Controller responsável pelo gerenciamento dos eventos.
 *
 * Responsabilidades:
 * - Expor endpoints HTTP relacionados aos eventos;
 * - Aplicar autorização global e contextual através dos Guards;
 * - Delegar regras de negócio ao EventsService;
 * - Documentar os endpoints utilizando Swagger.
 *
 * Segurança:
 * - Todas as rotas exigem JWT válido;
 * - A criação de eventos é exclusiva de ADMIN;
 * - As operações sobre eventos utilizam permissões contextuais;
 * - A listagem respeita os vínculos ativos do usuário.
 */
@ApiTags('events')
@ApiBearerAuth('Bearer')
@ApiUnauthorizedResponse({
  description: 'Token ausente, inválido ou expirado',
})
@ApiForbiddenResponse({
  description: 'Usuário autenticado sem permissão para acessar este recurso',
})
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  /**
   * Cria um novo evento.
   *
   * Endpoint:
   * POST /events
   *
   * Somente usuários com role global ADMIN podem criar eventos.
   */
  @ApiOperation({ summary: 'Criar evento' })
  @ApiCreatedResponse({
    description: 'Evento criado com sucesso',
    schema: {
      example: {
        id: 'b4305d4d-6b1d-45b2-a5dc-9dcafbc679fc',
        name: 'TRIAD Battle Finals 2026',
        slug: 'triad-battle-finals-2026',
        description: 'Etapa final do circuito TRIAD 2026.',
        location: 'São Paulo - SP',
        startDate: '2026-09-20T14:00:00.000Z',
        endDate: '2026-09-20T22:00:00.000Z',
        isActive: true,
        createdAt: '2026-06-23T07:55:07.597Z',
        updatedAt: '2026-06-23T07:55:07.597Z',
      },
    },
  })
  @ApiConflictResponse({
    description: 'Já existe um evento com este slug',
  })
  @Roles(RoleName.ADMIN)
  @Post()
  async create(@Body() dto: CreateEventDto): Promise<Event> {
    return this.eventsService.create(dto);
  }

  /**
   * Lista os eventos acessíveis ao usuário autenticado.
   *
   * Endpoint:
   * GET /events
   *
   * ADMIN recebe todos os eventos.
   * Os demais usuários recebem somente eventos com membership ativa.
   */
  @ApiOperation({ summary: 'Listar eventos' })
  @ApiOkResponse({
    description: 'Lista de eventos acessíveis ao usuário',
    schema: {
      example: [
        {
          id: 'b4305d4d-6b1d-45b2-a5dc-9dcafbc679fc',
          name: 'TRIAD Battle Finals 2026',
          slug: 'triad-battle-finals-2026',
          description: 'Etapa final do circuito TRIAD 2026.',
          location: 'São Paulo - SP',
          startDate: '2026-09-20T14:00:00.000Z',
          endDate: '2026-09-20T22:00:00.000Z',
          isActive: true,
          createdAt: '2026-06-23T07:55:07.597Z',
          updatedAt: '2026-06-23T07:55:07.597Z',
        },
      ],
    },
  })
  @Get()
  async findAll(@Req() request: AuthenticatedRequest): Promise<Event[]> {
    return this.eventsService.findAll(request.user);
  }

  /**
   * Busca um evento através do seu identificador.
   *
   * Endpoint:
   * GET /events/:eventId
   */
  @ApiOperation({ summary: 'Buscar evento por ID' })
  @ApiOkResponse({
    description: 'Evento encontrado com sucesso',
    schema: {
      example: {
        id: 'b4305d4d-6b1d-45b2-a5dc-9dcafbc679fc',
        name: 'TRIAD Battle Finals 2026',
        slug: 'triad-battle-finals-2026',
        description: 'Etapa final do circuito TRIAD 2026.',
        location: 'São Paulo - SP',
        startDate: '2026-09-20T14:00:00.000Z',
        endDate: '2026-09-20T22:00:00.000Z',
        isActive: true,
        createdAt: '2026-06-23T07:55:07.597Z',
        updatedAt: '2026-06-23T07:55:07.597Z',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Evento não encontrado',
  })
  @RequireEventPermissions(EventPermission.EVENT_READ)
  @Get(':eventId')
  async findOne(@Param('eventId') eventId: string): Promise<Event> {
    return this.eventsService.findOne(eventId);
  }

  /**
   * Atualiza parcialmente um evento existente.
   *
   * Endpoint:
   * PATCH /events/:eventId
   */
  @ApiOperation({ summary: 'Atualizar evento' })
  @ApiOkResponse({
    description: 'Evento atualizado com sucesso',
    schema: {
      example: {
        id: 'b4305d4d-6b1d-45b2-a5dc-9dcafbc679fc',
        name: 'TRIAD Battle Finals 2026 - Updated',
        slug: 'triad-battle-finals-2026',
        description: 'Etapa final do circuito TRIAD 2026 com ajustes.',
        location: 'São Paulo - SP',
        startDate: '2026-09-20T14:00:00.000Z',
        endDate: '2026-09-20T23:00:00.000Z',
        isActive: true,
        createdAt: '2026-06-23T07:55:07.597Z',
        updatedAt: '2026-06-23T08:10:00.000Z',
      },
    },
  })
  @ApiConflictResponse({
    description: 'Já existe um evento com este slug',
  })
  @ApiNotFoundResponse({
    description: 'Evento não encontrado',
  })
  @RequireEventPermissions(EventPermission.EVENT_UPDATE)
  @Patch(':eventId')
  async update(
    @Param('eventId') eventId: string,
    @Body() dto: UpdateEventDto,
  ): Promise<Event> {
    return this.eventsService.update(eventId, dto);
  }

  /**
   * Realiza uma desativação lógica (soft delete).
   *
   * Endpoint:
   * PATCH /events/:eventId/deactivate
   *
   * O registro não é removido do banco.
   * Apenas o campo isActive é alterado para false.
   */
  @ApiOperation({ summary: 'Desativar evento' })
  @ApiOkResponse({
    description: 'Evento desativado com sucesso',
    schema: {
      example: {
        id: 'b4305d4d-6b1d-45b2-a5dc-9dcafbc679fc',
        name: 'TRIAD Battle Finals 2026',
        slug: 'triad-battle-finals-2026',
        description: 'Etapa final do circuito TRIAD 2026.',
        location: 'São Paulo - SP',
        startDate: '2026-09-20T14:00:00.000Z',
        endDate: '2026-09-20T22:00:00.000Z',
        isActive: false,
        createdAt: '2026-06-23T07:55:07.597Z',
        updatedAt: '2026-06-23T08:15:00.000Z',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Evento não encontrado',
  })
  @RequireEventPermissions(EventPermission.EVENT_CLOSE)
  @Patch(':eventId/deactivate')
  async deactivate(@Param('eventId') eventId: string): Promise<Event> {
    return this.eventsService.deactivate(eventId);
  }
}
