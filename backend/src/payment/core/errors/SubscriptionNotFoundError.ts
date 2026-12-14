import { ErrorAbstract } from '../../../shared/error-abstract';

export class SubscriptionNotFoundError extends ErrorAbstract {
  constructor(message = 'No se encontró una suscripción para el usuario') {
    super(message, { code: 'SUBSCRIPTION_NOT_FOUND' });
  }
}
