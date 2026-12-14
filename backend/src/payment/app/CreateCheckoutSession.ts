import { Subscription } from '../core/Subscription';
import type { SubscriptionRepository } from '../core/SubscriptionRepository';
import type { StripeGateway } from '../core/StripeGateway';
import { PLANS } from '../core/Plan';
import { AlreadySubscribedError } from '../core/errors/AlreadySubscribedError';
import { PaymentProviderNotConfiguredError } from '../core/errors/PaymentProviderNotConfiguredError';

export type PaymentPlatform = 'web' | 'mobile';

export interface CreateCheckoutSessionInput {
  userId: string;
  email?: string;
  platform: PaymentPlatform;
  /** Deep link de la app móvil (Expo Go usa `exp://`, producción `sugarcheck://`). */
  returnUrl?: string;
}

export interface PaymentUrls {
  frontendUrl: string;
  mobileScheme: string;
  allowedMobileSchemes: string[];
}

export class CreateCheckoutSession {
  constructor(
    private readonly repository: SubscriptionRepository,
    private readonly gateway: StripeGateway,
    private readonly urls: PaymentUrls,
  ) {}

  async run({
    userId,
    email,
    platform,
    returnUrl,
  }: CreateCheckoutSessionInput): Promise<{ url: string }> {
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

    const baseUrl =
      platform === 'mobile'
        ? this.resolveMobileUrl(returnUrl)
        : `${this.urls.frontendUrl.replace(/\/+$/, '')}/planes`;

    const session = await this.gateway.createCheckoutSession({
      customerId,
      userId,
      email,
      successUrl: `${baseUrl}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${baseUrl}?checkout=cancel`,
      priceCents: PLANS.PREMIUM.priceCents,
      currency: PLANS.PREMIUM.currency.toLowerCase(),
      productName: 'SugarCheck Premium',
    });

    if (!session.url) {
      throw new PaymentProviderNotConfiguredError(
        'Stripe no devolvió una URL de pago válida',
      );
    }

    const subscription = current ?? Subscription.free(userId);
    subscription.stripeCustomerId = customerId;
    await this.repository.save(subscription);

    return { url: session.url };
  }

  /**
   * Solo aceptamos deep links de esquemas permitidos para evitar que el
   * `returnUrl` se convierta en un redirect abierto hacia otro sitio.
   */
  private resolveMobileUrl(returnUrl?: string): string {
    if (returnUrl) {
      const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(returnUrl)?.[1]?.toLowerCase();
      if (scheme && this.urls.allowedMobileSchemes.includes(scheme)) {
        return returnUrl;
      }
    }

    return `${this.urls.mobileScheme}://planes`;
  }
}
