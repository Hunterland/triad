// src/authorization/authorization.module.ts
// Modulo de autorização

import { Module } from '@nestjs/common';
import { EventAuthorizationService } from './event-authorization.service';
import { EventPermissionGuard } from './event-permission.guard';

@Module({
  providers: [EventAuthorizationService, EventPermissionGuard],
  exports: [EventAuthorizationService, EventPermissionGuard],
})
export class AuthorizationModule {}
