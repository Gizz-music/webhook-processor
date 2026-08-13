import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Payment } from './entities/payment.entity';
import { Subscription } from './entities/subscription.entity';

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  constructor(private readonly dataSource: DataSource) {}

  async processPaymentWebhook(
    body: any,
  ): Promise<{ success: boolean; message: string }> {
    const { payment_id, user_id, amount, status } = body;

    if (status !== 'CONFIRMED') {
      return { success: false, message: 'Status is not CONFIRMED' };
    }

    return await this.dataSource.transaction(
      async (transactionalEntityManager) => {
        const existingPayment = await transactionalEntityManager.findOne(
          Payment,
          {
            where: { payment_id },
          },
        );

        if (existingPayment) {
          this.logger.log(
            `Payment ${payment_id} already processed. Request skipped.`,
          );
          return { success: true, message: 'Already processed' };
        }

        try {
          const newPayment = transactionalEntityManager.create(Payment, {
            payment_id,
            user_id,
            amount,
            status,
          });
          await transactionalEntityManager.save(Payment, newPayment);

          const expiresAt = new Date();
          expiresAt.setDate(expiresAt.getDate() + 30);

          let subscription = await transactionalEntityManager.findOne(
            Subscription,
            {
              where: { user_id },
            },
          );

          if (subscription) {
            subscription.status = 'active';
            subscription.expires_at = expiresAt;
          } else {
            subscription = transactionalEntityManager.create(Subscription, {
              user_id,
              status: 'active',
              expires_at: expiresAt,
            });
          }
          await transactionalEntityManager.save(Subscription, subscription);

          this.logger.log(
            `Successfully activated subscription for user ${user_id}`,
          );
          return { success: true, message: 'Subscription activated' };
        } catch (error) {
          if (error.code === '23505') {
            this.logger.warn(
              `Race condition blocked for payment_id: ${payment_id}`,
            );
            return {
              success: true,
              message: 'Already processed (race condition)',
            };
          }
          throw error;
        }
      },
    );
  }
}
