import { Module } from '@nestjs/common';
import { ShoppingController } from './shopping.controller';
import { ShoppingService } from './shopping.service';
import { CheapestBasketService } from './cheapest-basket.service';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [RealtimeModule],
  controllers: [ShoppingController],
  providers: [ShoppingService, CheapestBasketService],
  exports: [ShoppingService],
})
export class ShoppingModule {}
