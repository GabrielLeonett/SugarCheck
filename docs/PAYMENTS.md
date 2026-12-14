# Módulo de pagos

SugarCheck usa **Stripe Checkout** para el plan Premium de **2 USD al mes**. El
plan Gratis es el estado por defecto de toda cuenta.

## Planes

| Código | Precio | Periodicidad |
| --- | --- | --- |
| `FREE` | 0 USD | — |
| `PREMIUM` | 2 USD | Mensual |

El catálogo vive en `backend/src/payment/core/Plan.ts`; la base de datos solo
guarda el plan y el estado de facturación de cada usuario (`Subscription`).

## Variables de entorno

Añade estas variables en el backend (`.env.development`, `.env.production` o
el panel de Railway):

```env
# backend
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
MOBILE_APP_SCHEME="sugarcheck"

# frontend (frontend/.env)
VITE_STRIPE_PUBLISHABLE_KEY="pk_test_..."
```

Con `VITE_STRIPE_PUBLISHABLE_KEY` la web monta el formulario de tarjeta de
Stripe dentro de `/planes` (Stripe Embedded Checkout). Sin esa clave, el botón
de mejora usa la página hospedada de Stripe como respaldo.

`FRONTEND_URL` se usa para las URLs de retorno de la web y `OAUTH_REDIRECT_SCHEMES`
para validar los deep links de la app móvil (`sugarcheck,exp,exps` por defecto).

> Sin `STRIPE_SECRET_KEY`, los endpoints de catálogo y consulta siguen
> funcionando, pero iniciar un checkout responde `503
> PAYMENT_PROVIDER_NOT_CONFIGURED`.

## Endpoints

Todos requieren sesión (`Authorization: Bearer` o cookie) salvo el webhook.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/payments/plans` | Catálogo de planes |
| `GET` | `/payments/subscription` | Plan y estado actual del usuario |
| `POST` | `/payments/checkout` | Crea una sesión de Stripe Checkout y devuelve `{ url }` |
| `POST` | `/payments/checkout/embedded` | Crea una sesión embebida y devuelve `{ sessionId, clientSecret }` |
| `POST` | `/payments/checkout/confirm` | Sincroniza el plan al volver del checkout (`{ sessionId }`) |
| `POST` | `/payments/billing-portal` | Crea el portal de facturación de Stripe y devuelve `{ url }` |
| `POST` | `/payments/webhook` | Webhook de Stripe (firma obligatoria) |

El body de `checkout` acepta `{ platform: "web" | "mobile", returnUrl?: string }`.
En móvil, `returnUrl` debe usar un esquema permitido; si no se envía, se usa
`MOBILE_APP_SCHEME://planes`.

## Webhook

Configura en Stripe el endpoint:

```
https://<tu-backend>/payments/webhook
```

Eventos utilizados:

- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_failed`

Los eventos se registran en `PaymentEvent` para que un reintento de Stripe no
duplique cambios.

### Probar en local

```bash
stripe login
stripe listen --forward-to localhost:3000/payments/webhook
```

Copia el `whsec_...` que imprime el CLI en `STRIPE_WEBHOOK_SECRET` y usa una
tarjeta de prueba como `4242 4242 4242 4242`.

## Flujo

1. La web o la app abre `/planes`, que muestra el plan actual.
2. Al pulsar “Mejorar”, el backend crea la sesión de Stripe Checkout.
3. En la web, Stripe.js monta el formulario de tarjeta (número, vencimiento,
   CVC y titular) dentro de la propia página. En móvil, el mismo formulario se
   abre en una vista web segura dentro de la app. El pago puede terminar con
   redirección a `/planes?checkout=success&session_id=...` o mediante el
   callback de Stripe Embedded Checkout.
4. La pantalla confirma la sesión (`/payments/checkout/confirm`) para activar
   el plan de inmediato; el webhook mantiene el estado en renovaciones y
   cancelaciones.
5. “Gestionar suscripción” abre el portal de facturación de Stripe.

> El plan se registra y se muestra en la interfaz, pero las funcionalidades de
> la app todavía no están bloqueadas por plan. Si más adelante quieres limitar
> funciones, añade un guard que consulte `GET /payments/subscription`.
