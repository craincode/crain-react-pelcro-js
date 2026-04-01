import { useStore } from "zustand/react";
import { createStore } from "zustand/vanilla";
import { persist } from "zustand/middleware";
import { PelcroActions } from "./pelcroActions";
import { PelcroCallbacks } from "./pelcroCallbacks";

export const initialState = {
  // View
  view: null,

  // Plans
  product: null,
  plan: null,
  isGift: false,
  isRenewingGift: false,
  giftRecipient: null,
  giftCode: "",
  subscriptionIdToRenew: null,
  subscriptionToManageMembers: null,
  isDonation: false,
  selectedDonationAmount: null,
  customDonationAmount: null,

  // E-commerce
  cartItems: [],
  order: null, // null | SKU[] | SKU,

  // invoices
  invoice: null,

  // couponCode
  couponCode: null,

  // memberships
  selectedMembership: null,

  // paymentMethods
  paymentMethodToDelete: null,
  paymentMethodToEdit: null,

  // User
  isAuthenticated: () => window.Pelcro.user.isAuthenticated(),
  selectedPaymentMethodId: null,
  selectedAddressId: null,
  addressIdToEdit: null
};

const createPelcroStore = () =>
  createStore(
    persist(
      (set, get) => {
        const actions = new PelcroActions(set, get);
        const eventCallbacks = new PelcroCallbacks();
        return {
          // Store setter
          set,
          ...initialState,
          // State actions
          ...actions,
          // Callbacks
          ...eventCallbacks
        };
      },
      {
        name: "pelcro-store",
        partialize: (state) => ({ cartItems: state.cartItems })
      }
    )
  );

const pelcroStore = createPelcroStore();

/**
 * React hook for accessing the Pelcro store.
 * Can be called with an optional selector: usePelcro(state => state.view)
 */
export const usePelcro = (selector) =>
  useStore(pelcroStore, selector);

// Expose vanilla store methods on the hook for non-React usage
usePelcro.getState = () => pelcroStore.getState();
usePelcro.setState = (partial) => pelcroStore.setState(partial);
usePelcro.subscribe = (listener) => pelcroStore.subscribe(listener);
usePelcro.getStore = () => pelcroStore.getState();

/**
 * Override internal implementation inside pelcro store
 * @param {function(storeSetter, storeGetter): object} fn
 */
usePelcro.override = (fn) => {
  const partialState = fn(pelcroStore.setState, pelcroStore.getState);
  pelcroStore.setState(partialState);
};

/* istanbul ignore next */
if (process.env.NODE_ENV === "development") {
  try {
    const { mountStoreDevtool } = require("simple-zustand-devtools");
    mountStoreDevtool("Pelcro Store", pelcroStore);
  } catch {
    // devtools not available
  }
}
