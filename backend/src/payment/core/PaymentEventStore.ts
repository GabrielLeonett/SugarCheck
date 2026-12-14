export interface PaymentEventStore {
  /**
   * Registra el evento. Devuelve `true` solo la primera vez que se ve el
   * `stripeEventId`; así los reintentos de Stripe no duplican cambios.
   */
  claim(stripeEventId: string, type: string): Promise<boolean>;
  /** Libera el evento para que Stripe pueda reintentarlo si el proceso falló. */
  release(stripeEventId: string): Promise<void>;
}
