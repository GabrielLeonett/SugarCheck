import { ErrorAbstract } from '../../../shared/error-abstract';

export class CheckoutSessionInvalidError extends ErrorAbstract {
  constructor(message = 'La sesión de pago no es válida o no pertenece al usuario') {
    super(message, { code: 'INVALID_CHECKOUT_SESSION' });
  }
}
