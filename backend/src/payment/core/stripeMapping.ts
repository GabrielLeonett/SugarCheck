import type { StripeCheckoutSession, StripeSubscription } from './StripeGateway';

function toDate(unixSeconds: unknown): Date | null {
  return typeof unixSeconds === 'number' ? new Date(unixSeconds * 1000) : null;
}

/**
 * La API 2025-03-31 de Stripe movió `current_period_end` del objeto
 * Subscription a cada SubscriptionItem. Aceptamos ambas formas para no atarnos
 * a una versión concreta de la API.
 */
export function mapStripeSubscription(raw: Record<string, any>): StripeSubscription {
  const firstItem = raw.items?.data?.[0];

  return {
    id: String(raw.id),
    customerId:
      typeof raw.customer === 'string' ? raw.customer : String(raw.customer?.id ?? ''),
    status: String(raw.status ?? 'incomplete'),
    currentPeriodEnd:
      toDate(raw.current_period_end) ?? toDate(firstItem?.current_period_end),
    cancelAtPeriodEnd: Boolean(raw.cancel_at_period_end),
    userId:
      raw.metadata?.userId ??
      raw.metadata?.user_id ??
      null,
  };
}

export function mapStripeCheckoutSession(
  raw: Record<string, any>,
): StripeCheckoutSession {
  return {
    id: String(raw.id),
    url: raw.url ?? null,
    userId: raw.client_reference_id ?? raw.metadata?.userId ?? null,
    customerId:
      typeof raw.customer === 'string' ? raw.customer : raw.customer?.id ?? null,
    subscriptionId:
      typeof raw.subscription === 'string'
        ? raw.subscription
        : raw.subscription?.id ?? null,
  };
}
