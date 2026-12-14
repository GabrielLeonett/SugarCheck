import { ErrorAbstract } from '../../../shared/error-abstract';

export class PaymentProviderNotConfiguredError extends ErrorAbstract {
  constructor(message = 'La pasarela de pago no está configurada') {
    super(message, { code: 'PAYMENT_PROVIDER_NOT_CONFIGURED', origin: 'infrastructure' });
  }
}
