import { Global, Module } from '@nestjs/common';
import { RealtimeGateway } from './realtime.gateway';

// Global so the services that end access (families, settings, auth) can
// evict or disconnect live sockets without each module re-importing this
// one — and without a circular import back into them.
@Global()
@Module({
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
