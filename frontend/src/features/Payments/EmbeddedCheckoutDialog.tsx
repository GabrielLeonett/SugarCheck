import { useEffect, useRef } from 'react';
import {
  Box,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import LockIcon from '@mui/icons-material/Lock';
import { loadStripe, type StripeEmbeddedCheckout } from '@stripe/stripe-js';
import useLanguage from '../../hooks/useLanguage';

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as
  | string
  | undefined;
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

interface EmbeddedCheckoutDialogProps {
  open: boolean;
  clientSecret: string | null;
  sessionId: string | null;
  onClose: () => void;
  onCompleted: (sessionId: string) => void;
  onError: (message: string) => void;
}

/**
 * Monta el formulario de tarjeta de Stripe dentro de la página. Los inputs
 * (número de tarjeta, vencimiento y CVC) son campos seguros de Stripe: los
 * datos nunca pasan por el backend de SugarCheck.
 */
export function EmbeddedCheckoutDialog({
  open,
  clientSecret,
  sessionId,
  onClose,
  onCompleted,
  onError,
}: EmbeddedCheckoutDialogProps) {
  const { t } = useLanguage('payments');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !clientSecret || !sessionId) return;

    let cancelled = false;
    let checkout: StripeEmbeddedCheckout | null = null;

    const mount = async () => {
      if (!stripePromise) {
        onError(t('checkoutError'));
        return;
      }

      const stripe = await stripePromise;
      if (!stripe) {
        onError(t('checkoutError'));
        return;
      }

      checkout = await stripe.createEmbeddedCheckoutPage({
        clientSecret,
        onComplete: () => onCompleted(sessionId),
      });

      if (cancelled) {
        checkout.destroy();
        return;
      }

      if (containerRef.current) {
        checkout.mount(containerRef.current);
      }
    };

    mount().catch((error) => {
      onError(error instanceof Error ? error.message : t('checkoutError'));
    });

    return () => {
      cancelled = true;
      checkout?.destroy();
    };
  }, [open, clientSecret, sessionId, onCompleted, onError, t]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: { borderRadius: 3 } } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 6 }}>
        <LockIcon color="success" fontSize="small" />
        <Box sx={{ flex: 1 }}>
          <Typography variant="h6" component="div">
            {t('premiumName')}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {t('securePayment')}
          </Typography>
        </Box>
        <IconButton
          aria-label={t('cancel', { defaultValue: 'Cerrar' })}
          onClick={onClose}
          sx={{ position: 'absolute', right: 12, top: 12 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 0 }}>
        {!clientSecret ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Box
            ref={containerRef}
            sx={{
              minHeight: 600,
              p: { xs: 1, sm: 2 },
              bgcolor: 'background.paper',
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
