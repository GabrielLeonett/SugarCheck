import type { SubscriptionRepository } from '../core/SubscriptionRepository';
import type { StripeGateway } from '../core/StripeGateway';
import { PaymentProviderNotConfiguredError } from '../core/errors/PaymentProviderNotConfiguredError';
import { SubscriptionNotFoundError } from '../core/errors/SubscriptionNotFoundError';

export class CreateBillingPortalSession {
  constructor(
    private readonly repository: SubscriptionRepository,
    private readonly gateway: StripeGateway,
    private readonly frontendUrl: string,
  ) {}

  async run(userId: string): Promise<{ url: string }> {
    if (!this.gateway.isConfigured()) {
      throw new PaymentProviderNotConfiguredError();
    }

    const subscription = await this.repository.findByUserId(userId);

    if (!subscription?.stripeCustomerId) {
      throw new SubscriptionNotFoundError();
    }

    return this.gateway.createBillingPortalSession({
      customerId: subscription.stripeCustomerId,
      returnUrl: `${this.frontendUrl.replace(/\/+$/, '')}/planes`,
    });
  }
}
