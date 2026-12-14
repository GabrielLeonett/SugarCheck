import { Subscription } from '../core/Subscription';
import type { SubscriptionRepository } from '../core/SubscriptionRepository';

export class GetSubscription {
  constructor(private readonly repository: SubscriptionRepository) {}

  async run(userId: string): Promise<Subscription> {
    const subscription = await this.repository.findByUserId(userId);
    return subscription ?? Subscription.free(userId);
  }
}
