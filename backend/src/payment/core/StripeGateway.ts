export interface StripeCustomer {
  id: string;
}

export interface StripeCheckoutSession {
  id: string;
  url: string | null;
  userId: string | null;
  customerId: string | null;
  subscriptionId: string | null;
}

export interface StripeEmbeddedCheckoutSession {
  sessionId: string;
  clientSecret: string;
}

export interface StripeSubscription {
  id: string;
  customerId: string;
  status: string;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  userId: string | null;
}

export interface StripeWebhookEvent {
  id: string;
  type: string;
  data: {
    object: Record<string, any>;
  };
}

export interface StripeGateway {
  isConfigured(): boolean;
  createCustomer(data: { email?: string; userId: string }): Promise<StripeCustomer>;
  createCheckoutSession(data: {
    customerId: string;
    userId: string;
    email?: string;
    successUrl: string;
    cancelUrl: string;
    priceCents: number;
    currency: string;
    productName: string;
  }): Promise<StripeCheckoutSession>;
  createEmbeddedCheckoutSession(data: {
    customerId: string;
    userId: string;
    email?: string;
    priceCents: number;
    currency: string;
    productName: string;
  }): Promise<StripeEmbeddedCheckoutSession>;
  retrieveCheckoutSession(sessionId: string): Promise<StripeCheckoutSession>;
  retrieveSubscription(subscriptionId: string): Promise<StripeSubscription>;
  createBillingPortalSession(data: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }>;
  constructWebhookEvent(payload: Buffer, signature: string): StripeWebhookEvent;
}
