import { CreateCheckoutSession } from '../../../src/payment/app/CreateCheckoutSession';
import { SyncStripeSubscription } from '../../../src/payment/app/SyncStripeSubscription';
import { Subscription } from '../../../src/payment/core/Subscription';
import { AlreadySubscribedError } from '../../../src/payment/core/errors/AlreadySubscribedError';
import { PaymentProviderNotConfiguredError } from '../../../src/payment/core/errors/PaymentProviderNotConfiguredError';
import type { StripeGateway } from '../../../src/payment/core/StripeGateway';
import type { SubscriptionRepository } from '../../../src/payment/core/SubscriptionRepository';

function createRepository(): jest.Mocked<SubscriptionRepository> {
  return {
    findByUserId: jest.fn(),
    findByStripeCustomerId: jest.fn(),
    findByStripeSubscriptionId: jest.fn(),
    save: jest.fn(async (subscription) => subscription),
  };
}

function createGateway(): jest.Mocked<StripeGateway> {
  return {
    isConfigured: jest.fn(() => true),
    createCustomer: jest.fn(async () => ({ id: 'cus_123' })),
    createCheckoutSession: jest.fn(async () => ({
      id: 'cs_123',
      url: 'https://checkout.stripe.test/session',
      userId: 'user-1',
      customerId: 'cus_123',
      subscriptionId: null,
    })),
    createEmbeddedCheckoutSession: jest.fn(),
    retrieveCheckoutSession: jest.fn(),
    retrieveSubscription: jest.fn(),
    createBillingPortalSession: jest.fn(),
    constructWebhookEvent: jest.fn(),
  };
}

const urls = {
  frontendUrl: 'https://app.test',
  mobileScheme: 'sugarcheck',
  allowedMobileSchemes: ['sugarcheck', 'exp', 'exps'],
};

describe('CreateCheckoutSession', () => {
  it('creates a monthly Stripe checkout for the web', async () => {
    const repository = createRepository();
    const gateway = createGateway();
    repository.findByUserId.mockResolvedValue(null);

    const useCase = new CreateCheckoutSession(repository, gateway, urls);
    const result = await useCase.run({
      userId: 'user-1',
      email: 'warrior@test.com',
      platform: 'web',
    });

    expect(result.url).toBe('https://checkout.stripe.test/session');
    expect(gateway.createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cus_123',
        priceCents: 200,
        currency: 'usd',
        successUrl:
          'https://app.test/planes?checkout=success&session_id={CHECKOUT_SESSION_ID}',
      }),
    );
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', plan: 'FREE' }),
    );
  });

  it('uses the mobile deep link when it has an allowed scheme', async () => {
    const repository = createRepository();
    const gateway = createGateway();
    repository.findByUserId.mockResolvedValue(null);

    const useCase = new CreateCheckoutSession(repository, gateway, urls);
    await useCase.run({
      userId: 'user-1',
      platform: 'mobile',
      returnUrl: 'sugarcheck://planes',
    });

    expect(gateway.createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        successUrl:
          'sugarcheck://planes?checkout=success&session_id={CHECKOUT_SESSION_ID}',
      }),
    );
  });

  it('rejects premium users and unconfigured providers', async () => {
    const repository = createRepository();
    const gateway = createGateway();
    repository.findByUserId.mockResolvedValue(
      new Subscription('user-1', 'PREMIUM', 'ACTIVE', 'cus_123', 'sub_123'),
    );

    const useCase = new CreateCheckoutSession(repository, gateway, urls);
    await expect(
      useCase.run({ userId: 'user-1', platform: 'web' }),
    ).rejects.toBeInstanceOf(AlreadySubscribedError);

    gateway.isConfigured.mockReturnValue(false);
    await expect(
      useCase.run({ userId: 'user-2', platform: 'web' }),
    ).rejects.toBeInstanceOf(PaymentProviderNotConfiguredError);
  });
});

describe('SyncStripeSubscription', () => {
  it('activates Premium for active subscriptions', async () => {
    const repository = createRepository();
    repository.findByUserId.mockResolvedValue(Subscription.free('user-1'));

    const useCase = new SyncStripeSubscription(repository);
    const result = await useCase.run({
      stripeSubscription: {
        id: 'sub_123',
        customerId: 'cus_123',
        status: 'active',
        currentPeriodEnd: new Date('2026-01-13T00:00:00.000Z'),
        cancelAtPeriodEnd: false,
        userId: 'user-1',
      },
    });

    expect(result?.plan).toBe('PREMIUM');
    expect(result?.status).toBe('ACTIVE');
    expect(result?.isPremium).toBe(true);
  });

  it('returns to Free when Stripe cancels the subscription', async () => {
    const repository = createRepository();
    repository.findByUserId.mockResolvedValue(
      new Subscription('user-1', 'PREMIUM', 'ACTIVE', 'cus_123', 'sub_123'),
    );

    const useCase = new SyncStripeSubscription(repository);
    const result = await useCase.run({
      stripeSubscription: {
        id: 'sub_123',
        customerId: 'cus_123',
        status: 'canceled',
        currentPeriodEnd: new Date('2026-01-13T00:00:00.000Z'),
        cancelAtPeriodEnd: true,
        userId: 'user-1',
      },
    });

    expect(result?.plan).toBe('FREE');
    expect(result?.status).toBe('CANCELED');
    expect(result?.isPremium).toBe(false);
  });
});
