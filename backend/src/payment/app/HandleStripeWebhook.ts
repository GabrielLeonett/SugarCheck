import type { PaymentEventStore } from '../core/PaymentEventStore';
import type { StripeGateway, StripeWebhookEvent } from '../core/StripeGateway';
import type { SubscriptionRepository } from '../core/SubscriptionRepository';
import {
  mapStripeCheckoutSession,
  mapStripeSubscription,
} from '../core/stripeMapping';
import { SyncStripeSubscription } from './SyncStripeSubscription';

export class HandleStripeWebhook {
  constructor(
    private readonly eventStore: PaymentEventStore,
    private readonly repository: SubscriptionRepository,
    private readonly gateway: StripeGateway,
    private readonly syncStripeSubscription: SyncStripeSubscription,
  ) {}

  async run(event: StripeWebhookEvent): Promise<void> {
    const isNew = await this.eventStore.claim(event.id, event.type);
    if (!isNew) return;

    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          const session = mapStripeCheckoutSession(event.data.object);

          if (session.subscriptionId) {
            const stripeSubscription = await this.gateway.retrieveSubscription(
              session.subscriptionId,
            );
            await this.syncStripeSubscription.run({
              stripeSubscription,
              userId: session.userId,
            });
          }
          break;
        }

        case 'customer.subscription.created':
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted': {
          await this.syncStripeSubscription.run({
            stripeSubscription: mapStripeSubscription(event.data.object),
          });
          break;
        }

        case 'invoice.payment_failed': {
          const raw = event.data.object;
          const subscriptionId =
            typeof raw.subscription === 'string'
              ? raw.subscription
              : raw.subscription?.id;
          const customerId =
            typeof raw.customer === 'string' ? raw.customer : raw.customer?.id;

          const subscription =
            (subscriptionId &&
              (await this.repository.findByStripeSubscriptionId(subscriptionId))) ||
            (customerId &&
              (await this.repository.findByStripeCustomerId(customerId)));

          if (subscription) {
            subscription.status = 'PAST_DUE';
            await this.repository.save(subscription);
          }
          break;
        }

        default:
          // Stripe envía muchos eventos que no afectan el plan del usuario.
          break;
      }
    } catch (error) {
      await this.eventStore.release(event.id);
      throw error;
    }
  }
}
