import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { PaymentController } from './payment/payment.controller';
import { PaymentService } from './payment/payment.service';

import { User } from './payment/entities/user.entity';
import { Payment } from './payment/entities/payment.entity';
import { Subscription } from './payment/entities/subscription.entity';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: 'postgres://postgres:postgres@localhost:5432/subscription_payment',
      entities: [User, Payment, Subscription],
      synchronize: true,
    }),
    TypeOrmModule.forFeature([User, Payment, Subscription]),
  ],
  controllers: [PaymentController],
  providers: [PaymentService],
})
export class AppModule {}
