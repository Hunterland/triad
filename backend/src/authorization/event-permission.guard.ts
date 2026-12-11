import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EventAuthorizationService } from './event-authorization.service';
import { EventResourceResolverService } from './event-resource-resolver.service';
import {
  EVENT_PERMISSIONS_KEY,
  EVENT_RESOURCE_KEY,
} from './event-permission.decorator';
import { EventPermission } from './event-permissions';
import { EventResourceKey } from './event-resource-resolver.service';

interface RequestUser {
  id: string;
  roles?: string[];
}

interface RequestWithUser {
  user?: RequestUser;
  params?: Record<string, string | undefined>;
  body?: Record<string, string | undefined>;
}

@Injectable()
export class EventPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorizationService: EventAuthorizationService,
    private readonly resourceResolver: EventResourceResolverService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = context.getHandler();
    const controller = context.getClass();

    const requiredPermissions = this.reflector.getAllAndOverride<
      EventPermission[]
    >(EVENT_PERMISSIONS_KEY, [handler, controller]);

    if (!requiredPermissions?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Usuário não autenticado.');
    }

    // ADMIN possui acesso global.
    if (this.authorizationService.isAdmin(user)) {
      return true;
    }

    const params = request.params ?? {};

    const resource = this.reflector.getAllAndOverride<
      EventResourceKey | undefined
    >(EVENT_RESOURCE_KEY, [handler, controller]);

    let eventId: string;

    if (resource) {
      const body = request.body ?? {};
      const resourceId = params[resource] ?? body[resource];

      if (!resourceId) {
        throw new ForbiddenException(
          `A rota exige o parâmetro ${resource} para autorização contextual.`,
        );
      }

      eventId = await this.resourceResolver.resolveEventId(
        resource,
        resourceId,
        params,
      );

      // Impede que um recurso de outro evento seja acessado
      // usando um eventId diferente na URL.
      const requestedEventId = params.eventId ?? body.eventId;

      if (requestedEventId && requestedEventId !== eventId) {
        throw new NotFoundException(
          'Recurso não encontrado ou com vínculo inconsistente.',
        );
      }
    } else {
      // Compatibilidade com rotas que já usam eventId diretamente.
      if (!params.eventId) {
        throw new ForbiddenException(
          'Esta rota exige um eventId ou recurso para autorização contextual.',
        );
      }

      eventId = params.eventId;
    }

    const authorized = await this.authorizationService.hasPermissions(
      user,
      eventId,
      requiredPermissions,
    );

    if (!authorized) {
      throw new ForbiddenException(
        'Você não possui permissão para esta operação.',
      );
    }

    return true;
  }
}
