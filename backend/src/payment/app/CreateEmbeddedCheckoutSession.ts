import { Subscription } from '../core/Subscription';
import type { SubscriptionRepository } from '../core/SubscriptionRepository';
import type { StripeGateway } from '../core/StripeGateway';
import { PLANS } from '../core/Plan';
import { AlreadySubscribedError } from '../core/errors/AlreadySubscribedError';
import { PaymentProviderNotConfiguredError } from '../core/errors/PaymentProviderNotConfiguredError';

export interface CreateEmbeddedCheckoutSessionInput {
  userId: string;
  email?: string;
}

/**
 * Crea una sesión de Stripe Checkout embebida. El frontend monta el formulario
 * de tarjeta dentro de la propia página con Stripe.js; los datos de la tarjeta
 * nunca pasan por nuestros servidores.
 */
export class CreateEmbeddedCheckoutSession {
  constructor(
    private readonly repository: SubscriptionRepository,
    private readonly gateway: StripeGateway,
  ) {}

  async run({
    userId,
    email,
  }: CreateEmbeddedCheckoutSessionInput): Promise<{
    sessionId: string;
    clientSecret: string;
  }> {
    if (!this.gateway.isConfigured()) {
      throw new PaymentProviderNotConfiguredError();
    }

    const current = await this.repository.findByUserId(userId);
    if (current?.isPremium) {
      throw new AlreadySubscribedError();
    }

    const customerId =
      current?.stripeCustomerId ??
      (await this.gateway.createCustomer({ email, userId })).id;

    const session = await this.gateway.createEmbeddedCheckoutSession({
      customerId,
      userId,
      email,
      priceCents: PLANS.PREMIUM.priceCents,
      currency: PLANS.PREMIUM.currency.toLowerCase(),
      productName: 'SugarCheck Premium',
    });

    const subscription = current ?? Subscription.free(userId);
    subscription.stripeCustomerId = customerId;
    await this.repository.save(subscription);

    return session;
  }
}
