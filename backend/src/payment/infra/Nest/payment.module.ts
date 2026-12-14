import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthModule } from '../../../auth/infra/auth.module';
import { PrismaService } from '../../../shared/infrastructure/prisma.service';
import { GetPlans } from '../../app/GetPlans';
import { GetSubscription } from '../../app/GetSubscription';
import { CreateCheckoutSession } from '../../app/CreateCheckoutSession';
import { CreateEmbeddedCheckoutSession } from '../../app/CreateEmbeddedCheckoutSession';
import { ConfirmCheckoutSession } from '../../app/ConfirmCheckoutSession';
import { CreateBillingPortalSession } from '../../app/CreateBillingPortalSession';
import { SyncStripeSubscription } from '../../app/SyncStripeSubscription';
import { HandleStripeWebhook } from '../../app/HandleStripeWebhook';
import { PrismaSubscriptionRepository } from '../PrismaSubscriptionRepository';
import { PrismaPaymentEventStore } from '../PrismaPaymentEventStore';
import { StripeService } from '../stripe.service';
import { PaymentController } from './payment.controller';
import { StripeWebhookController } from './stripe-webhook.controller';

/**
 * `FRONTEND_URL`/`CORS_ORIGIN` pueden venir con varios orígenes separados por
 * coma. Para las URLs de retorno de Stripe solo sirve el primero.
 */
function firstUrl(value?: string): string | undefined {
  return value
    ?.split(',')
    .map((url) => url.trim())
    .filter(Boolean)[0];
}

@Module({
  imports: [AuthModule],
  controllers: [PaymentController, StripeWebhookController],
  providers: [
    PrismaService,
    StripeService,
    { provide: 'StripeGateway', useExisting: StripeService },
    { provide: 'SubscriptionRepository', useClass: PrismaSubscriptionRepository },
    { provide: 'PaymentEventStore', useClass: PrismaPaymentEventStore },
    GetPlans,
    {
      provide: GetSubscription,
      useFactory: (repository: PrismaSubscriptionRepository) =>
        new GetSubscription(repository),
      inject: ['SubscriptionRepository'],
    },
    {
      provide: SyncStripeSubscription,
      useFactory: (repository: PrismaSubscriptionRepository) =>
        new SyncStripeSubscription(repository),
      inject: ['SubscriptionRepository'],
    },
    {
      provide: CreateCheckoutSession,
      useFactory: (
        repository: PrismaSubscriptionRepository,
        gateway: StripeService,
        config: ConfigService,
      ) =>
        new CreateCheckoutSession(repository, gateway, {
          frontendUrl:
            firstUrl(config.get<string>('FRONTEND_URL')) ??
            firstUrl(config.get<string>('CORS_ORIGIN')) ??
            'http://localhost:5173',
          mobileScheme: config.get<string>('MOBILE_APP_SCHEME') ?? 'sugarcheck',
          allowedMobileSchemes: (
            config.get<string>('OAUTH_REDIRECT_SCHEMES') ??
            config.get<string>('MOBILE_APP_SCHEME') ??
            'sugarcheck,exp,exps'
          )
            .split(',')
            .map((scheme) => scheme.trim().toLowerCase())
            .filter(Boolean),
        }),
      inject: ['SubscriptionRepository', 'StripeGateway', ConfigService],
    },
    {
      provide: CreateEmbeddedCheckoutSession,
      useFactory: (
        repository: PrismaSubscriptionRepository,
        gateway: StripeService,
      ) => new CreateEmbeddedCheckoutSession(repository, gateway),
      inject: ['SubscriptionRepository', 'StripeGateway'],
    },
    {
      provide: ConfirmCheckoutSession,
      useFactory: (
        gateway: StripeService,
        repository: PrismaSubscriptionRepository,
        sync: SyncStripeSubscription,
      ) => new ConfirmCheckoutSession(gateway, repository, sync),
      inject: ['StripeGateway', 'SubscriptionRepository', SyncStripeSubscription],
    },
    {
      provide: CreateBillingPortalSession,
      useFactory: (
        repository: PrismaSubscriptionRepository,
        gateway: StripeService,
        config: ConfigService,
      ) =>
        new CreateBillingPortalSession(
          repository,
          gateway,
          firstUrl(config.get<string>('FRONTEND_URL')) ??
            'http://localhost:5173',
        ),
      inject: ['SubscriptionRepository', 'StripeGateway', ConfigService],
    },
    {
      provide: HandleStripeWebhook,
      useFactory: (
        eventStore: PrismaPaymentEventStore,
        repository: PrismaSubscriptionRepository,
        gateway: StripeService,
        sync: SyncStripeSubscription,
      ) => new HandleStripeWebhook(eventStore, repository, gateway, sync),
      inject: [
        'PaymentEventStore',
        'SubscriptionRepository',
        'StripeGateway',
        SyncStripeSubscription,
      ],
    },
  ],
})
export class PaymentModule {}
