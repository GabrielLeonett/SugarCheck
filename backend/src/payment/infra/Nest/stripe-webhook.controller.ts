import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { StripeService } from '../stripe.service';
import { HandleStripeWebhook } from '../../app/HandleStripeWebhook';

@Controller('payments')
export class StripeWebhookController {
  constructor(
    private readonly stripeService: StripeService,
    private readonly handleStripeWebhook: HandleStripeWebhook,
  ) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async handle(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    if (!req.rawBody || !signature) {
      throw new BadRequestException('Firma o cuerpo del webhook ausente');
    }

    try {
      const event = this.stripeService.constructWebhookEvent(
        req.rawBody,
        signature,
      );
      await this.handleStripeWebhook.run(event);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      if (error instanceof Error && error.name === 'StripeSignatureVerificationError') {
        throw new BadRequestException('La firma del webhook no es válida');
      }
      throw error;
    }

    return { received: true };
  }
}
