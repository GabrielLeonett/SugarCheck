import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import type {
  StripeCheckoutSession,
  StripeCustomer,
  StripeEmbeddedCheckoutSession,
  StripeGateway,
  StripeSubscription,
  StripeWebhookEvent,
} from '../core/StripeGateway';
import {
  mapStripeCheckoutSession,
  mapStripeSubscription,
} from '../core/stripeMapping';
import { PaymentProviderNotConfiguredError } from '../core/errors/PaymentProviderNotConfiguredError';

@Injectable()
export class StripeService implements StripeGateway {
  private readonly logger = new Logger(StripeService.name);
  private readonly client: Stripe | null;

  constructor(private readonly config: ConfigService) {
    const secretKey = this.config.get<string>('STRIPE_SECRET_KEY');
    this.client = secretKey ? new Stripe(secretKey) : null;

    if (!this.client) {
      this.logger.warn(
        'STRIPE_SECRET_KEY no está configurada: el módulo de pagos responderá 503 en las operaciones de cobro.',
      );
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  private getClient(): Stripe {
    if (!this.client) {
      throw new PaymentProviderNotConfiguredError();
    }
    return this.client;
  }

  async createCustomer(data: {
    email?: string;
    userId: string;
  }): Promise<StripeCustomer> {
    const customer = await this.getClient().customers.create({
      email: data.email,
      metadata: { userId: data.userId },
    });

    return { id: customer.id };
  }

  async createCheckoutSession(data: {
    customerId: string;
    userId: string;
    email?: string;
    successUrl: string;
    cancelUrl: string;
    priceCents: number;
    currency: string;
    productName: string;
  }): Promise<StripeCheckoutSession> {
    const session = await this.getClient().checkout.sessions.create({
      mode: 'subscription',
      customer: data.customerId,
      client_reference_id: data.userId,
      customer_update: { address: 'auto' },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: data.currency,
            unit_amount: data.priceCents,
            recurring: { interval: 'month' },
            product_data: { name: data.productName },
          },
        },
      ],
      metadata: { userId: data.userId },
      subscription_data: { metadata: { userId: data.userId } },
      success_url: data.successUrl,
      cancel_url: data.cancelUrl,
      allow_promotion_codes: true,
    });

    return mapStripeCheckoutSession(session as unknown as Record<string, any>);
  }

  async createEmbeddedCheckoutSession(data: {
    customerId: string;
    userId: string;
    email?: string;
    priceCents: number;
    currency: string;
    productName: string;
  }): Promise<StripeEmbeddedCheckoutSession> {
    const session = await this.getClient().checkout.sessions.create({
      ui_mode: 'embedded',
      redirect_on_completion: 'never',
      mode: 'subscription',
      customer: data.customerId,
      client_reference_id: data.userId,
      customer_update: { address: 'auto' },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: data.currency,
            unit_amount: data.priceCents,
            recurring: { interval: 'month' },
            product_data: { name: data.productName },
          },
        },
      ],
      metadata: { userId: data.userId },
      subscription_data: { metadata: { userId: data.userId } },
    });

    if (!session.client_secret) {
      throw new PaymentProviderNotConfiguredError(
        'Stripe no devolvió el secreto de la sesión de pago',
      );
    }

    return {
      sessionId: session.id,
      clientSecret: session.client_secret,
    };
  }

  async retrieveCheckoutSession(sessionId: string): Promise<StripeCheckoutSession> {
    const session = await this.getClient().checkout.sessions.retrieve(sessionId, {
      expand: ['subscription', 'customer'],
    });

    return mapStripeCheckoutSession(session as unknown as Record<string, any>);
  }

  async retrieveSubscription(subscriptionId: string): Promise<StripeSubscription> {
    const subscription = await this.getClient().subscriptions.retrieve(subscriptionId);
    return mapStripeSubscription(subscription as unknown as Record<string, any>);
  }

  async createBillingPortalSession(data: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }> {
    const session = await this.getClient().billingPortal.sessions.create({
      customer: data.customerId,
      return_url: data.returnUrl,
    });

    return { url: session.url };
  }

  constructWebhookEvent(payload: Buffer, signature: string): StripeWebhookEvent {
    const secret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');

    if (!secret) {
      throw new PaymentProviderNotConfiguredError(
        'STRIPE_WEBHOOK_SECRET no está configurada',
      );
    }

    return this.getClient().webhooks.constructEvent(
      payload,
      signature,
      secret,
    ) as unknown as StripeWebhookEvent;
  }
}
