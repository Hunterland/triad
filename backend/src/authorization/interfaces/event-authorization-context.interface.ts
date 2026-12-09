// src/authorization/interfaces/event-authorization-context.interface.ts
// representa o usuário, o evento, a função contextual e o nível de organizador.

import { EventPermission } from '../event-permissions';

export type EventAuthorizationRole =
  | 'ORGANIZER'
  | 'JUDGE'
  | 'STAFF'
  | 'ATHLETE';

export type EventOrganizerLevel = 'OWNER' | 'COLLABORATOR' | null;

export interface EventAuthorizationContext {
  userId: string;
  eventId: string;
  role: EventAuthorizationRole;
  organizerLevel: EventOrganizerLevel;
  membershipId: string;
  permissions: EventPermission[];
}
