import { ErrorAbstract } from '../../../shared/error-abstract';

export class AlreadySubscribedError extends ErrorAbstract {
  constructor(message = 'El usuario ya tiene una suscripción de pago activa') {
    super(message, { code: 'ALREADY_SUBSCRIBED' });
  }
}
