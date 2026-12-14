import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma.service';
import type { PaymentEventStore } from '../core/PaymentEventStore';

@Injectable()
export class PrismaPaymentEventStore implements PaymentEventStore {
  constructor(private readonly prisma: PrismaService) {}

  async claim(stripeEventId: string, type: string): Promise<boolean> {
    try {
      await this.prisma.paymentEvent.create({
        data: { stripeEventId, type },
      });
      return true;
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        return false;
      }
      throw error;
    }
  }

  async release(stripeEventId: string): Promise<void> {
    await this.prisma.paymentEvent.deleteMany({ where: { stripeEventId } });
  }
}
