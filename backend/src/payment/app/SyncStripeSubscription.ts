import { Subscription, type SubscriptionStatus } from '../core/Subscription';
import type { SubscriptionRepository } from '../core/SubscriptionRepository';
import type { StripeSubscription } from '../core/StripeGateway';

const PREMIUM_STATUSES = new Set(['active', 'trialing', 'past_due']);

const STATUS_MAP: Record<string, SubscriptionStatus> = {
  active: 'ACTIVE',
  trialing: 'ACTIVE',
  past_due: 'PAST_DUE',
  canceled: 'CANCELED',
  unpaid: 'UNPAID',
  incomplete: 'INCOMPLETE',
  incomplete_expired: 'CANCELED',
  paused: 'CANCELED',
};

export interface SyncStripeSubscriptionInput {
  stripeSubscription: StripeSubscription;
  /** Puede venir del metadata o del usuario autenticado que confirma el pago. */
  userId?: string | null;
}

/**
 * Aplica el estado real de Stripe sobre la suscripción local. Es idempotente:
 * Stripe puede enviar el mismo cambio por webhook y por la confirmación del
 * checkout, y el resultado siempre es el mismo.
 */
export class SyncStripeSubscription {
  constructor(private readonly repository: SubscriptionRepository) {}

  async run({
    stripeSubscription,
    userId,
  }: SyncStripeSubscriptionInput): Promise<Subscription | null> {
    const resolvedUserId = userId ?? stripeSubscription.userId;

    let subscription: Subscription | null = null;

    if (resolvedUserId) {
      subscription = await this.repository.findByUserId(resolvedUserId);
    }

    subscription =
      subscription ??
      (await this.repository.findByStripeSubscriptionId(stripeSubscription.id)) ??
      (await this.repository.findByStripeCustomerId(stripeSubscription.customerId));

    if (!subscription) {
      if (!resolvedUserId) return null;
      subscription = Subscription.free(resolvedUserId);
    }

    const isPremium = PREMIUM_STATUSES.has(stripeSubscription.status);

    subscription.plan = isPremium ? 'PREMIUM' : 'FREE';
    subscription.status = STATUS_MAP[stripeSubscription.status] ?? 'INCOMPLETE';
    subscription.stripeCustomerId = stripeSubscription.customerId;
    subscription.stripeSubscriptionId = stripeSubscription.id;
    subscription.currentPeriodEnd = stripeSubscription.currentPeriodEnd;
    subscription.cancelAtPeriodEnd = stripeSubscription.cancelAtPeriodEnd;

    return this.repository.save(subscription);
  }
}
