import { create } from 'zustand';
import { paymentsApi, type Subscription } from '../apis/payments';

interface SubscriptionState {
  subscription: Subscription | null;
  loading: boolean;
  loaded: boolean;
  load: () => Promise<Subscription | null>;
  setSubscription: (subscription: Subscription) => void;
  reset: () => void;
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  subscription: null,
  loading: false,
  loaded: false,

  load: async () => {
    if (get().loading) return get().subscription;
    set({ loading: true });
    try {
      const subscription = await paymentsApi.getSubscription();
      set({ subscription, loaded: true });
      return subscription;
    } finally {
      set({ loading: false });
    }
  },

  setSubscription: (subscription) =>
    set({ subscription, loaded: true, loading: false }),

  reset: () => set({ subscription: null, loaded: false, loading: false }),
}));
