import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { PaymentService } from './payment.service';

interface WebhookPayload {
  payment_id: string;
  user_id: number;
  amount: number;
  status: string;
}

@Controller('webhook')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post('payment')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(@Body() body: WebhookPayload) {
    return await this.paymentService.processPaymentWebhook(body);
  }
}
