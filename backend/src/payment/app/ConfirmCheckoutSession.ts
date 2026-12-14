import type { StripeGateway } from '../core/StripeGateway';
import type { SubscriptionRepository } from '../core/SubscriptionRepository';
import { Subscription } from '../core/Subscription';
import { CheckoutSessionInvalidError } from '../core/errors/CheckoutSessionInvalidError';
import { PaymentProviderNotConfiguredError } from '../core/errors/PaymentProviderNotConfiguredError';
import { SyncStripeSubscription } from './SyncStripeSubscription';

export class ConfirmCheckoutSession {
  constructor(
    private readonly gateway: StripeGateway,
    private readonly repository: SubscriptionRepository,
    private readonly syncStripeSubscription: SyncStripeSubscription,
  ) {}

  async run(userId: string, sessionId: string): Promise<Subscription> {
    if (!this.gateway.isConfigured()) {
      throw new PaymentProviderNotConfiguredError();
    }

    const session = await this.gateway.retrieveCheckoutSession(sessionId);

    if (session.userId && session.userId !== userId) {
      throw new CheckoutSessionInvalidError();
    }

    if (!session.subscriptionId) {
      throw new CheckoutSessionInvalidError(
        'La sesión de pago todavía no tiene una suscripción asociada',
      );
    }

    const stripeSubscription = await this.gateway.retrieveSubscription(
      session.subscriptionId,
    );

    const synced = await this.syncStripeSubscription.run({
      stripeSubscription,
      userId,
    });

    if (!synced) {
      throw new CheckoutSessionInvalidError();
    }

    if (!synced.stripeCustomerId && session.customerId) {
      synced.stripeCustomerId = session.customerId;
      return this.repository.save(synced);
    }

    return synced;
  }
}
