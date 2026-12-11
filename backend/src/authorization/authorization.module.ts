import { Module } from '@nestjs/common';
import { EventAuthorizationService } from './event-authorization.service';
import { EventPermissionGuard } from './event-permission.guard';
import { EventResourceResolverService } from './event-resource-resolver.service';

@Module({
  providers: [
    EventAuthorizationService,
    EventResourceResolverService,
    EventPermissionGuard,
  ],
  exports: [
    EventAuthorizationService,
    EventResourceResolverService,
    EventPermissionGuard,
  ],
})
export class AuthorizationModule {}
