// src/authorization/event-authorization.service.ts
// Núcleo de autorização:
// Responsabilidades:
//  - Reconhecer ADMIN e permitir acesso global.
//  - Buscar membership ativa do usuário no evento.
//  - Resolver a função contextual.
//  - Resolver permissões fixas.
//  - Impedir acesso sem membership.
//  - Não confundir StaffMember com autorização.

import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EventPermission } from './event-permissions';
import { EventAuthorizationContext } from './interfaces/event-authorization-context.interface';

interface AuthorizationUser {
  id: string;
  roles?: string[];
}

type MembershipRow = {
  id: string;
  role: string;
  organizerLevel: string | null;
};

const ORGANIZER_OWNER_PERMISSIONS = [
  EventPermission.EVENT_READ,
  EventPermission.EVENT_UPDATE,
  EventPermission.EVENT_PUBLISH,
  EventPermission.EVENT_CLOSE,
  EventPermission.CATEGORY_MANAGE,
  EventPermission.REGISTRATION_READ,
  EventPermission.REGISTRATION_MANAGE,
  EventPermission.ATHLETE_READ,
  EventPermission.ATHLETE_MANAGE,
  EventPermission.CREW_READ,
  EventPermission.CREW_MANAGE,
  EventPermission.MEMBER_INVITE,
  EventPermission.MEMBER_READ,
  EventPermission.MEMBER_MANAGE,
  EventPermission.OWNER_TRANSFER,
  EventPermission.STAFF_READ,
  EventPermission.STAFF_MANAGE,
  EventPermission.JUDGE_ASSIGN,
  EventPermission.JUDGING_CONFIGURE,
  EventPermission.BRACKET_READ,
  EventPermission.BRACKET_MANAGE,
  EventPermission.SCORECARD_READ,
  EventPermission.SCORECARD_REOPEN,
  EventPermission.RESULT_READ,
] as const;

const ORGANIZER_COLLABORATOR_PERMISSIONS = [
  EventPermission.EVENT_READ,
  EventPermission.EVENT_UPDATE,
  EventPermission.CATEGORY_MANAGE,
  EventPermission.REGISTRATION_READ,
  EventPermission.REGISTRATION_MANAGE,
  EventPermission.ATHLETE_READ,
  EventPermission.ATHLETE_MANAGE,
  EventPermission.CREW_READ,
  EventPermission.CREW_MANAGE,
  EventPermission.MEMBER_INVITE,
  EventPermission.STAFF_READ,
  EventPermission.STAFF_MANAGE,
  EventPermission.JUDGE_ASSIGN,
  EventPermission.JUDGING_CONFIGURE,
  EventPermission.BRACKET_READ,
  EventPermission.BRACKET_MANAGE,
  EventPermission.RESULT_READ,
] as const;

const JUDGE_PERMISSIONS = [
  EventPermission.EVENT_READ,
  EventPermission.BRACKET_READ,
  EventPermission.SCORECARD_READ,
  EventPermission.SCORECARD_SUBMIT,
  EventPermission.RESULT_READ,
] as const;

const STAFF_PERMISSIONS = [
  EventPermission.EVENT_READ,
  EventPermission.BRACKET_READ,
  EventPermission.STAFF_READ,
  EventPermission.RESULT_READ,
] as const;

const ATHLETE_PERMISSIONS = [
  EventPermission.EVENT_READ,
  EventPermission.REGISTRATION_READ,
  EventPermission.BRACKET_READ,
  EventPermission.RESULT_READ,
] as const;

@Injectable()
export class EventAuthorizationService {
  constructor(private readonly prisma: PrismaService) {}

  isAdmin(user: AuthorizationUser): boolean {
    return user.roles?.includes('ADMIN') ?? false;
  }

  async resolveContext(
    user: AuthorizationUser,
    eventId: string,
  ): Promise<EventAuthorizationContext> {
    if (this.isAdmin(user)) {
      throw new ForbiddenException(
        'ADMIN não precisa de contexto de membership.',
      );
    }

    const rows = await this.prisma.$queryRaw<MembershipRow[]>`
      SELECT "id", "role", "organizerLevel"
      FROM "event_memberships"
      WHERE "userId" = ${user.id}
        AND "eventId" = ${eventId}
        AND "status" = 'ACTIVE'
      LIMIT 1
    `;

    const membership = rows[0];

    if (!membership) {
      throw new ForbiddenException(
        'Você não possui vínculo ativo com este evento.',
      );
    }

    const permissions = this.resolvePermissions(
      membership.role,
      membership.organizerLevel,
    );

    return {
      userId: user.id,
      eventId,
      role: membership.role as EventAuthorizationContext['role'],
      organizerLevel:
        membership.organizerLevel as EventAuthorizationContext['organizerLevel'],
      membershipId: membership.id,
      permissions,
    };
  }

  resolvePermissions(
    role: string,
    organizerLevel: string | null,
  ): EventPermission[] {
    if (role === 'ORGANIZER') {
      if (organizerLevel === 'OWNER') {
        return [...ORGANIZER_OWNER_PERMISSIONS];
      }

      if (organizerLevel === 'COLLABORATOR') {
        return [...ORGANIZER_COLLABORATOR_PERMISSIONS];
      }

      return [];
    }

    if (role === 'JUDGE') {
      return [...JUDGE_PERMISSIONS];
    }

    if (role === 'STAFF') {
      return [...STAFF_PERMISSIONS];
    }

    if (role === 'ATHLETE') {
      return [...ATHLETE_PERMISSIONS];
    }

    return [];
  }

  async hasPermissions(
    user: AuthorizationUser,
    eventId: string,
    requiredPermissions: EventPermission[],
  ): Promise<boolean> {
    if (this.isAdmin(user)) {
      return true;
    }

    const context = await this.resolveContext(user, eventId);

    return requiredPermissions.every((permission) =>
      context.permissions.includes(permission),
    );
  }
}
