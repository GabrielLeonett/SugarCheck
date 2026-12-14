import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import LockIcon from '@mui/icons-material/Lock';
import Navbar from '../../components/layout/Header/Navbar';
import Footer from '../../components/layout/Footer/Footer';
import { CardBase } from '../../components/ui/Cards/CardBase';
import { ButtonBase } from '../../components/ui/Buttons/ButtonBase';
import useLanguage from '../../hooks/useLanguage';
import { useUiStore } from '../../stores/uiStore';
import { useSubscriptionStore } from '../../stores/subscriptionStore';
import { paymentsApi, type Plan, type PlanCode } from '../../apis/payments';
import { EmbeddedCheckoutDialog } from './EmbeddedCheckoutDialog';

const CARD_MAX_WIDTH = 1040;

function formatPrice(plan: Plan, language: string) {
  return new Intl.NumberFormat(language, {
    style: 'currency',
    currency: plan.currency,
    minimumFractionDigits: plan.priceCents % 100 === 0 ? 0 : 2,
  }).format(plan.priceCents / 100);
}

export function PlansPage() {
  const { t, language } = useLanguage('payments');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const showToast = useUiStore((s) => s.showToast);

  const subscription = useSubscriptionStore((s) => s.subscription);
  const setStoreSubscription = useSubscriptionStore((s) => s.setSubscription);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<PlanCode | 'portal' | null>(null);
  const [embedded, setEmbedded] = useState<{
    clientSecret: string;
    sessionId: string;
  } | null>(null);
  const handledCheckout = useRef(false);
  const hasEmbeddedCheckout = Boolean(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

  const load = useCallback(async () => {
    const [plansResult, subscriptionResult] = await Promise.all([
      paymentsApi.getPlans(),
      paymentsApi.getSubscription(),
    ]);
    setPlans(plansResult);
    setStoreSubscription(subscriptionResult);
  }, [setStoreSubscription]);

  useEffect(() => {
    let cancelled = false;

    load()
      .catch((error) => {
        if (!cancelled) {
          showToast(
            'error',
            error instanceof Error ? error.message : t('checkoutError'),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [load, showToast, t]);

  useEffect(() => {
    const checkout = searchParams.get('checkout');
    const sessionId = searchParams.get('session_id');

    if (!checkout || handledCheckout.current) return;
    handledCheckout.current = true;

    const confirm = async () => {
      try {
        if (checkout === 'success' && sessionId) {
          await paymentsApi.confirmCheckout(sessionId);
          await load();
          showToast('success', t('success'));
        } else if (checkout === 'success') {
          await load();
        } else if (checkout === 'cancel') {
          showToast('info', t('canceled'));
        }
      } catch (error) {
        showToast(
          'error',
          error instanceof Error ? error.message : t('confirmError'),
        );
        await load().catch(() => undefined);
      } finally {
        navigate('/planes', { replace: true });
      }
    };

    confirm();
  }, [searchParams, load, navigate, showToast, t]);

  const handleCheckout = async () => {
    setWorking('PREMIUM');
    try {
      if (hasEmbeddedCheckout) {
        const session = await paymentsApi.createEmbeddedCheckout();
        setEmbedded(session);
        return;
      }

      // Sin publishable key no podemos montar Stripe.js: usamos la página
      // hospedada de Stripe como respaldo.
      const { url } = await paymentsApi.createCheckout('web');
      window.location.assign(url);
    } catch (error) {
      showToast(
        'error',
        error instanceof Error ? error.message : t('checkoutError'),
      );
    } finally {
      setWorking(null);
    }
  };

  const handleEmbeddedCompleted = useCallback(
    async (sessionId: string) => {
      try {
        await paymentsApi.confirmCheckout(sessionId);
        await load();
        showToast('success', t('success'));
      } catch (error) {
        showToast(
          'error',
          error instanceof Error ? error.message : t('confirmError'),
        );
        await load().catch(() => undefined);
      } finally {
        setEmbedded(null);
      }
    },
    [load, showToast, t],
  );

  const handleEmbeddedError = useCallback(
    (message: string) => {
      showToast('error', message);
      setEmbedded(null);
    },
    [showToast],
  );

  const handlePortal = async () => {
    setWorking('portal');
    try {
      const { url } = await paymentsApi.createBillingPortal('web');
      window.location.assign(url);
    } catch (error) {
      showToast(
        'error',
        error instanceof Error ? error.message : t('checkoutError'),
      );
      setWorking(null);
    }
  };

  const formatDate = (value: string | null) => {
    if (!value) return '';
    return new Date(value).toLocaleDateString(language, {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  const isPremium = subscription?.isPremium ?? false;

  return (
    <>
      <Navbar />
      <Box
        component="main"
        sx={{
          minHeight: '100vh',
          py: { xs: 4, md: 7 },
          px: { xs: 2, sm: 3 },
          bgcolor: 'background.default',
        }}
      >
        <Box sx={{ maxWidth: CARD_MAX_WIDTH, mx: 'auto' }}>
          <Typography variant="h4" component="h1" align="center" sx={{ mb: 1.5 }}>
            {t('title')}
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            align="center"
            sx={{ mb: 5, maxWidth: 680, mx: 'auto' }}
          >
            {t('subtitle')}
          </Typography>

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
              <CircularProgress />
            </Box>
          ) : (
            <Grid container spacing={4} sx={{ justifyContent: 'center', alignItems: 'stretch' }}>
              {plans.map((plan) => {
                const premium = plan.code === 'PREMIUM';
                const current = subscription?.plan === plan.code;
                const price = formatPrice(plan, language);

                return (
                  <Grid key={plan.code} size={{ xs: 12, md: 6 }}>
                    <CardBase
                      elevation={premium ? 6 : 2}
                      sx={{
                        position: 'relative',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        p: { xs: 1.5, sm: 2 },
                        borderRadius: 4,
                        border: premium ? 2 : 1,
                        borderColor: premium ? 'primary.main' : 'divider',
                        overflow: 'visible',
                      }}
                    >
                      {premium && (
                        <Chip
                          label={t('premiumBadge')}
                          color="primary"
                          size="small"
                          sx={{
                            position: 'absolute',
                            top: -14,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            fontWeight: 700,
                          }}
                        />
                      )}

                      <Box sx={{ p: 2 }}>
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1,
                            mb: 1,
                          }}
                        >
                          <Typography variant="h5" component="h2">
                            {premium ? t('premiumName') : t('freeName')}
                          </Typography>
                          {current && (
                            <Chip
                              label={t('currentPlan')}
                              size="small"
                              variant="outlined"
                              color="success"
                            />
                          )}
                        </Box>

                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ minHeight: 42 }}
                        >
                          {premium ? t('premiumTagline') : t('freeTagline')}
                        </Typography>

                        <Box sx={{ display: 'flex', alignItems: 'baseline', mt: 3, mb: 2 }}>
                          <Typography
                            variant="h2"
                            component="span"
                            sx={{ fontSize: { xs: 42, sm: 54 }, fontWeight: 700 }}
                          >
                            {price}
                          </Typography>
                          <Typography
                            variant="body1"
                            color="text.secondary"
                            sx={{ ml: 1 }}
                          >
                            {plan.interval === 'month' ? t('perMonth') : ''}
                          </Typography>
                        </Box>

                        <Divider sx={{ my: 2 }} />

                        <List dense disablePadding>
                          {plan.featureKeys.map((feature) => (
                            <ListItem key={feature} disableGutters sx={{ py: 0.6 }}>
                              <ListItemIcon sx={{ minWidth: 34 }}>
                                <CheckCircleIcon
                                  fontSize="small"
                                  color={premium ? 'primary' : 'success'}
                                />
                              </ListItemIcon>
                              <ListItemText
                                primary={
                                  <Typography variant="body2">
                                    {t(`features.${feature}`)}
                                  </Typography>
                                }
                              />
                            </ListItem>
                          ))}
                        </List>
                      </Box>

                      <Box sx={{ mt: 'auto', p: 2, pt: 0 }}>
                        {premium ? (
                          <ButtonBase
                            fullWidth
                            size="large"
                            variant="contained"
                            disabled={working !== null || (isPremium && working === 'PREMIUM')}
                            onClick={isPremium ? handlePortal : handleCheckout}
                            sx={{ py: 1.4, fontWeight: 700 }}
                          >
                            {working === 'PREMIUM' || working === 'portal'
                              ? t('processing')
                              : isPremium
                                ? t('manage')
                                : t('upgrade')}
                          </ButtonBase>
                        ) : (
                          <ButtonBase fullWidth size="large" variant="outlined" disabled>
                            {current ? t('currentPlanButton') : t('freePlan')}
                          </ButtonBase>
                        )}

                        {current && subscription?.currentPeriodEnd && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            align="center"
                            sx={{ display: 'block', mt: 1.5 }}
                          >
                            {subscription.cancelAtPeriodEnd
                              ? t('cancelAtPeriodEnd', {
                                  date: formatDate(subscription.currentPeriodEnd),
                                })
                              : t('renewal', {
                                  date: formatDate(subscription.currentPeriodEnd),
                                })}
                          </Typography>
                        )}

                        {current && subscription?.status === 'PAST_DUE' && (
                          <Typography
                            variant="caption"
                            color="error"
                            align="center"
                            sx={{ display: 'block', mt: 1.5 }}
                          >
                            {t('status.PAST_DUE')}
                          </Typography>
                        )}
                      </Box>
                    </CardBase>
                  </Grid>
                );
              })}
            </Grid>
          )}

          <Box
            sx={{
              mt: 5,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 1,
              textAlign: 'center',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <LockIcon fontSize="small" color="success" />
              <Typography variant="body2" color="text.secondary">
                {t('securePayment')}
              </Typography>
            </Box>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ maxWidth: 620 }}
            >
              {t('billingNote')}
            </Typography>
          </Box>
        </Box>
      </Box>
      <Footer />

      <EmbeddedCheckoutDialog
        open={Boolean(embedded)}
        clientSecret={embedded?.clientSecret ?? null}
        sessionId={embedded?.sessionId ?? null}
        onClose={() => setEmbedded(null)}
        onCompleted={handleEmbeddedCompleted}
        onError={handleEmbeddedError}
      />
    </>
  );
}
