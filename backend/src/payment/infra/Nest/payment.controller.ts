import { Body, Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../../auth/infra/auth.guard';
import { GetPlans } from '../../app/GetPlans';
import { GetSubscription } from '../../app/GetSubscription';
import { CreateCheckoutSession } from '../../app/CreateCheckoutSession';
import { CreateEmbeddedCheckoutSession } from '../../app/CreateEmbeddedCheckoutSession';
import { ConfirmCheckoutSession } from '../../app/ConfirmCheckoutSession';
import { CreateBillingPortalSession } from '../../app/CreateBillingPortalSession';
import { CreateCheckoutSessionDTO } from './DTOs/create-checkout-session.dto';
import { ConfirmCheckoutSessionDTO } from './DTOs/confirm-checkout-session.dto';
import { CreateBillingPortalDTO } from './DTOs/create-billing-portal.dto';

@Controller('payments')
@UseGuards(AuthGuard)
export class PaymentController {
  constructor(
    private readonly getPlans: GetPlans,
    private readonly getSubscription: GetSubscription,
    private readonly createCheckoutSession: CreateCheckoutSession,
    private readonly createEmbeddedCheckoutSession: CreateEmbeddedCheckoutSession,
    private readonly confirmCheckoutSession: ConfirmCheckoutSession,
    private readonly createBillingPortalSession: CreateBillingPortalSession,
  ) {}

  @Get('plans')
  async plans() {
    return this.getPlans.run();
  }

  @Get('subscription')
  async subscription(@Request() req: any) {
    const userId = req.user?.sub || req.user?.id;
    const subscription = await this.getSubscription.run(userId);
    return subscription.toPlain();
  }

  @Post('checkout')
  async checkout(@Request() req: any, @Body() body: CreateCheckoutSessionDTO) {
    const userId = req.user?.sub || req.user?.id;
    return this.createCheckoutSession.run({
      userId,
      email: req.user?.email,
      platform: body.platform ?? 'web',
      returnUrl: body.returnUrl,
    });
  }

  @Post('checkout/embedded')
  async embeddedCheckout(@Request() req: any) {
    const userId = req.user?.sub || req.user?.id;
    return this.createEmbeddedCheckoutSession.run({
      userId,
      email: req.user?.email,
    });
  }

  @Post('checkout/confirm')
  async confirm(@Request() req: any, @Body() body: ConfirmCheckoutSessionDTO) {
    const userId = req.user?.sub || req.user?.id;
    const subscription = await this.confirmCheckoutSession.run(
      userId,
      body.sessionId,
    );
    return subscription.toPlain();
  }

  @Post('billing-portal')
  async billingPortal(@Request() req: any, @Body() _body: CreateBillingPortalDTO) {
    const userId = req.user?.sub || req.user?.id;
    return this.createBillingPortalSession.run(userId);
  }
}
