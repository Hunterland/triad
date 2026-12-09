// src/authorization/event-permission.guard.ts

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EventAuthorizationService } from './event-authorization.service';
import { EVENT_PERMISSIONS_KEY } from './event-permission.decorator';
import { EventPermission } from './event-permissions';

interface RequestUser {
  id: string;
  roles?: string[];
}

interface RequestWithUser {
  user?: RequestUser;
  params?: Record<string, string>;
}

@Injectable()
export class EventPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorizationService: EventAuthorizationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<
      EventPermission[]
    >(EVENT_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    // Rotas sem metadata continuam seguindo seus Guards atuais.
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

    const eventId = request.params?.eventId;

    if (!eventId) {
      throw new ForbiddenException(
        'Esta rota exige um eventId para autorização contextual.',
      );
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
