import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { Button } from '@/components/Button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuthStore } from '@/src/stores/authStore';
import {
  showErrorAlert,
  showSuccessAlert,
} from '@/src/stores/systemAlertStore';
import { paymentsApi, type Plan } from '@/src/apis/payments';
import { useSubscriptionStore } from '@/src/stores/subscriptionStore';

export default function PlansScreen() {
  const { t, i18n } = useTranslation(['payments', 'common', 'auth']);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const authUser = useAuthStore((state) => state.user);
  const { checkout, session_id: sessionId } = useLocalSearchParams<{
    checkout?: string;
    session_id?: string;
  }>();

  const subscription = useSubscriptionStore((s) => s.subscription);
  const setStoreSubscription = useSubscriptionStore((s) => s.setSubscription);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<'PREMIUM' | 'portal' | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const handledCheckout = useRef(false);
  const handledWebCheckout = useRef(false);

  const load = useCallback(async () => {
    const [plansResult, subscriptionResult] = await Promise.all([
      paymentsApi.getPlans(),
      paymentsApi.getSubscription(),
    ]);
    setPlans(plansResult);
    setStoreSubscription(subscriptionResult);
  }, [setStoreSubscription]);

  useEffect(() => {
    if (!authUser) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    load()
      .catch((error) => {
        if (!cancelled) {
          showErrorAlert(
            error instanceof Error ? error.message : t('payments:checkoutError'),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authUser, load, t]);

  useEffect(() => {
    if (!checkout || handledCheckout.current) return;
    handledCheckout.current = true;

    const confirm = async () => {
      try {
        if (checkout === 'success' && sessionId) {
          await paymentsApi.confirmCheckout(sessionId);
          await load();
          showSuccessAlert(t('payments:success'));
        } else if (checkout === 'success') {
          await load();
        } else if (checkout === 'cancel') {
          showErrorAlert(t('payments:canceled'), t('payments:title'));
        }
      } catch (error) {
        showErrorAlert(
          error instanceof Error ? error.message : t('payments:confirmError'),
        );
        await load().catch(() => undefined);
      } finally {
        router.replace('/planes' as never);
      }
    };

    confirm();
  }, [checkout, sessionId, load, router, t]);

  const formatPrice = (plan: Plan) => {
    if (plan.priceCents === 0) return t('payments:freePlan');
    return new Intl.NumberFormat(i18n.language, {
      style: 'currency',
      currency: plan.currency,
      minimumFractionDigits: plan.priceCents % 100 === 0 ? 0 : 2,
    }).format(plan.priceCents / 100);
  };

  const formatDate = (value: string | null) => {
    if (!value) return '';
    return new Date(value).toLocaleDateString(i18n.language, {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  const confirmCheckout = useCallback(
    async (checkoutSessionId: string) => {
      try {
        await paymentsApi.confirmCheckout(checkoutSessionId);
        await load();
        showSuccessAlert(t('payments:success'));
      } catch (error) {
        showErrorAlert(
          error instanceof Error ? error.message : t('payments:confirmError'),
        );
        await load().catch(() => undefined);
      } finally {
        setWorking(null);
      }
    },
    [load, t],
  );

  const handleCheckoutNavigation = (url: string): boolean => {
    if (url.includes('checkout=success')) {
      if (handledWebCheckout.current) return false;
      handledWebCheckout.current = true;

      const checkoutSessionId = /[?&]session_id=([^&]+)/.exec(url)?.[1];
      setCheckoutUrl(null);
      setWorking('PREMIUM');

      if (checkoutSessionId) {
        confirmCheckout(decodeURIComponent(checkoutSessionId));
      } else {
        load().finally(() => setWorking(null));
      }
      return false;
    }

    if (url.includes('checkout=cancel')) {
      handledWebCheckout.current = true;
      setCheckoutUrl(null);
      showErrorAlert(t('payments:canceled'), t('payments:title'));
      return false;
    }

    return true;
  };

  const handleCheckout = async () => {
    setWorking('PREMIUM');
    handledCheckout.current = false;
    handledWebCheckout.current = false;
    try {
      if (Platform.OS === 'web') {
        const { url } = await paymentsApi.createCheckout('web');
        globalThis.location.assign(url);
        return;
      }

      // Abrimos Stripe Checkout dentro de la app: el formulario de tarjeta
      // (número, vencimiento y CVC) se muestra en esta pantalla.
      const { url } = await paymentsApi.createCheckout(
        'mobile',
        Linking.createURL('planes'),
      );
      setCheckoutUrl(url);
    } catch (error) {
      showErrorAlert(
        error instanceof Error ? error.message : t('payments:checkoutError'),
      );
    } finally {
      setWorking(null);
    }
  };

  const handlePortal = async () => {
    setWorking('portal');
    try {
      if (Platform.OS === 'web') {
        const { url } = await paymentsApi.createBillingPortal('web');
        globalThis.location.assign(url);
        return;
      }

      const { url } = await paymentsApi.createBillingPortal('mobile');
      await WebBrowser.openBrowserAsync(url);
      await load().catch(() => undefined);
    } catch (error) {
      showErrorAlert(
        error instanceof Error ? error.message : t('payments:checkoutError'),
      );
    } finally {
      setWorking(null);
    }
  };

  const isPremium = subscription?.isPremium ?? false;

  return (
    <ThemedView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common:back')}
          style={styles.backButton}
        >
          <FontAwesome name="arrow-left" size={20} color={colors.primary.main} />
        </TouchableOpacity>
        <ThemedText type="h5" style={styles.headerTitle}>
          {t('payments:title')}
        </ThemedText>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <ThemedText muted style={styles.subtitle}>
          {t('payments:subtitle')}
        </ThemedText>

        {!authUser ? (
          <Card style={styles.card}>
            <ThemedText>{t('payments:loginRequired')}</ThemedText>
            <Button
              title={t('auth:login')}
              onPress={() => router.push('/auth/login')}
              style={styles.actionButton}
            />
          </Card>
        ) : loading ? (
          <ActivityIndicator
            color={colors.primary.main}
            style={styles.loader}
            size="large"
          />
        ) : (
          plans.map((plan) => {
            const premium = plan.code === 'PREMIUM';
            const current = subscription?.plan === plan.code;

            return (
              <Card
                key={plan.code}
                style={[
                  styles.card,
                  premium && {
                    borderWidth: 2,
                    borderColor: colors.primary.main,
                  },
                ]}
              >
                <View style={styles.planHeader}>
                  <ThemedText type="h5">
                    {premium ? t('payments:premiumName') : t('payments:freeName')}
                  </ThemedText>
                  {current && (
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: colors.primary[100] },
                      ]}
                    >
                      <ThemedText
                        style={[styles.badgeText, { color: colors.primary[700] }]}
                      >
                        {t('payments:currentPlan')}
                      </ThemedText>
                    </View>
                  )}
                  {!current && premium && (
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: colors.primary.main },
                      ]}
                    >
                      <ThemedText
                        style={[
                          styles.badgeText,
                          { color: colors.primary.contrastText },
                        ]}
                      >
                        {t('payments:premiumBadge')}
                      </ThemedText>
                    </View>
                  )}
                </View>

                <ThemedText muted style={styles.tagline}>
                  {premium
                    ? t('payments:premiumTagline')
                    : t('payments:freeTagline')}
                </ThemedText>

                <View style={styles.priceRow}>
                  <ThemedText style={styles.price}>{formatPrice(plan)}</ThemedText>
                  {plan.interval === 'month' && (
                    <ThemedText muted>{t('payments:perMonth')}</ThemedText>
                  )}
                </View>

                <View style={[styles.divider, { backgroundColor: colors.divider }]} />

                {plan.featureKeys.map((feature) => (
                  <View key={feature} style={styles.featureRow}>
                    <FontAwesome
                      name="check-circle"
                      size={16}
                      color={premium ? colors.primary.main : colors.success.main}
                    />
                    <ThemedText style={styles.featureText}>
                      {t(`payments:features.${feature}`)}
                    </ThemedText>
                  </View>
                ))}

                <View style={styles.actionWrapper}>
                  {premium ? (
                    <Button
                      title={
                        working !== null
                          ? t('payments:processing')
                          : isPremium
                            ? t('payments:manage')
                            : t('payments:upgrade')
                      }
                      onPress={isPremium ? handlePortal : handleCheckout}
                      loading={working !== null}
                      disabled={working !== null}
                    />
                  ) : (
                    <Button
                      title={
                        current
                          ? t('payments:currentPlanButton')
                          : t('payments:freePlan')
                      }
                      onPress={() => undefined}
                      variant="outlined"
                      disabled
                    />
                  )}

                  {current && subscription?.currentPeriodEnd && (
                    <ThemedText muted style={styles.renewalText}>
                      {subscription.cancelAtPeriodEnd
                        ? t('payments:cancelAtPeriodEnd', {
                            date: formatDate(subscription.currentPeriodEnd),
                          })
                        : t('payments:renewal', {
                            date: formatDate(subscription.currentPeriodEnd),
                          })}
                    </ThemedText>
                  )}
                </View>
              </Card>
            );
          })
        )}

        <View style={styles.secureRow}>
          <FontAwesome name="lock" size={14} color={colors.success.main} />
          <ThemedText muted style={styles.secureText}>
            {t('payments:securePayment')}
          </ThemedText>
        </View>
        <ThemedText muted style={styles.billingNote}>
          {t('payments:billingNote')}
        </ThemedText>
      </ScrollView>

      <Modal
        visible={Boolean(checkoutUrl)}
        animationType="slide"
        onRequestClose={() => setCheckoutUrl(null)}
      >
        <View
          style={[
            styles.checkoutContainer,
            {
              backgroundColor: colors.background.default,
              paddingTop: insets.top,
            },
          ]}
        >
          <View style={styles.checkoutHeader}>
            <TouchableOpacity
              onPress={() => setCheckoutUrl(null)}
              accessibilityRole="button"
              accessibilityLabel={t('common:back')}
              style={styles.backButton}
            >
              <FontAwesome name="close" size={22} color={colors.text.primary} />
            </TouchableOpacity>
            <ThemedText type="h6" style={styles.checkoutTitle}>
              {t('payments:premiumName')}
            </ThemedText>
            <View style={styles.backButton} />
          </View>

          {checkoutUrl && (
            <WebView
              source={{ uri: checkoutUrl }}
              onShouldStartLoadWithRequest={({ url }) =>
                handleCheckoutNavigation(url)
              }
              startInLoadingState
              renderLoading={() => (
                <View
                  style={[
                    styles.webLoading,
                    { backgroundColor: colors.background.default },
                  ]}
                >
                  <ActivityIndicator size="large" color={colors.primary.main} />
                </View>
              )}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: { width: 32, height: 32, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center' },
  content: { paddingHorizontal: 16 },
  subtitle: { textAlign: 'center', marginBottom: 20, fontSize: 14 },
  loader: { marginTop: 40 },
  card: { padding: 20, marginVertical: 10 },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  badge: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  tagline: { fontSize: 13, marginBottom: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 8 },
  price: { fontSize: 40, fontWeight: '700' },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 14 },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 5,
  },
  featureText: { flex: 1, fontSize: 13 },
  actionWrapper: { marginTop: 16 },
  actionButton: { marginTop: 12 },
  renewalText: { textAlign: 'center', fontSize: 12, marginTop: 10 },
  secureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
  },
  secureText: { fontSize: 12 },
  billingNote: { fontSize: 11, textAlign: 'center', marginTop: 6 },
  checkoutContainer: { flex: 1 },
  checkoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(128,128,128,0.35)',
  },
  checkoutTitle: { flex: 1, textAlign: 'center' },
  webLoading: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
