// src/authorization/event-permissions.ts
// Centraliza o catálogo de permissões de eventos.

export enum EventPermission {
  EVENT_READ = 'event:read',
  EVENT_UPDATE = 'event:update',
  EVENT_PUBLISH = 'event:publish',
  EVENT_CLOSE = 'event:close',

  CATEGORY_MANAGE = 'category:manage',

  REGISTRATION_READ = 'registration:read',
  REGISTRATION_MANAGE = 'registration:manage',

  ATHLETE_READ = 'athlete:read',
  ATHLETE_MANAGE = 'athlete:manage',

  CREW_READ = 'crew:read',
  CREW_MANAGE = 'crew:manage',

  MEMBER_INVITE = 'member:invite',
  MEMBER_READ = 'member:read',
  MEMBER_MANAGE = 'member:manage',
  OWNER_TRANSFER = 'owner:transfer',

  STAFF_READ = 'staff:read',
  STAFF_MANAGE = 'staff:manage',

  JUDGE_ASSIGN = 'judge:assign',
  JUDGING_CONFIGURE = 'judging:configure',

  BRACKET_READ = 'bracket:read',
  BRACKET_MANAGE = 'bracket:manage',

  SCORECARD_READ = 'scorecard:read',
  SCORECARD_SUBMIT = 'scorecard:submit',
  SCORECARD_REOPEN = 'scorecard:reopen',

  RESULT_READ = 'result:read',
}

export type EventPermissionValue = `${EventPermission}`;
