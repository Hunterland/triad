import { SetMetadata } from '@nestjs/common';
import { EventResourceKey } from './event-resource-resolver.service';
import { EventPermission } from './event-permissions';

export const EVENT_PERMISSIONS_KEY = 'event_permissions';
export const EVENT_RESOURCE_KEY = 'event_resource';

export const RequireEventPermissions = (...permissions: EventPermission[]) =>
  SetMetadata(EVENT_PERMISSIONS_KEY, permissions);

export const RequireEventResource = (resource: EventResourceKey) =>
  SetMetadata(EVENT_RESOURCE_KEY, resource);
