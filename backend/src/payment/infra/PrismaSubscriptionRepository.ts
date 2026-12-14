import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma.service';
import type { SubscriptionRepository } from '../core/SubscriptionRepository';
import {
  Subscription as SubscriptionEntity,
  type SubscriptionStatus,
} from '../core/Subscription';
import type { PlanCode } from '../core/Plan';

interface SubscriptionRow {
  userId: string;
  plan: string;
  status: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

@Injectable()
export class PrismaSubscriptionRepository implements SubscriptionRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(row: SubscriptionRow): SubscriptionEntity {
    return new SubscriptionEntity(
      row.userId,
      row.plan as PlanCode,
      row.status as SubscriptionStatus,
      row.stripeCustomerId,
      row.stripeSubscriptionId,
      row.currentPeriodEnd,
      row.cancelAtPeriodEnd,
    );
  }

  async findByUserId(userId: string): Promise<SubscriptionEntity | null> {
    const row = await this.prisma.subscription.findUnique({ where: { userId } });
    return row ? this.toDomain(row) : null;
  }

  async findByStripeCustomerId(customerId: string): Promise<SubscriptionEntity | null> {
    const row = await this.prisma.subscription.findUnique({
      where: { stripeCustomerId: customerId },
    });
    return row ? this.toDomain(row) : null;
  }

  async findByStripeSubscriptionId(
    subscriptionId: string,
  ): Promise<SubscriptionEntity | null> {
    const row = await this.prisma.subscription.findUnique({
      where: { stripeSubscriptionId: subscriptionId },
    });
    return row ? this.toDomain(row) : null;
  }

  async save(subscription: SubscriptionEntity): Promise<SubscriptionEntity> {
    const data = {
      plan: subscription.plan,
      status: subscription.status,
      stripeCustomerId: subscription.stripeCustomerId,
      stripeSubscriptionId: subscription.stripeSubscriptionId,
      currentPeriodEnd: subscription.currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    };

    const row = await this.prisma.subscription.upsert({
      where: { userId: subscription.userId },
      update: data,
      create: { userId: subscription.userId, ...data },
    });

    return this.toDomain(row);
  }
}
