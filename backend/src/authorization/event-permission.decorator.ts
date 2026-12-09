// src/authorization/event-permission.decorator.ts
// Decorator para exigir permissões de eventos em rotas específicas.

import { SetMetadata } from '@nestjs/common';
import { EventPermission } from './event-permissions';

export const EVENT_PERMISSIONS_KEY = 'event_permissions';

export const RequireEventPermissions = (...permissions: EventPermission[]) =>
  SetMetadata(EVENT_PERMISSIONS_KEY, permissions);
