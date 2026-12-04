"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { clearOrderDraft, getOrderDraftServerSnapshot, getOrderDraftSnapshot, subscribeToOrderDraft, updateOrderDraft } from "@/lib/orderDraftStore";
import { matchingCheckoutItemIds } from "@/lib/checkoutCart";
import { createDefaultConfiguration } from "@/lib/productCatalog";
import { getCartQuantity } from "@/lib/orderPricing";
import { DEFAULT_PRICE_CATALOG, type PriceCatalog } from "@/lib/pricingCatalog";
import type { ApiEnvelope } from "@/types/address";
import type { CartItem, CustomerDetails, PlateConfiguration } from "@/types/order";

const emptyAddress = { addressLine1: "", addressLine2: "", town: "", county: "", postcode: "", country: "United Kingdom" };
const defaultCustomer: CustomerDetails = {
  firstName: "", lastName: "", email: "", telephone: "", deliveryAddress: emptyAddress,
  billingSameAsDelivery: true, billingAddress: emptyAddress, additionalNotes: "",
};
const CHECKOUT_CART_KEY = "regitech-pending-checkout-cart";

type OrderFlowContextValue = {
  config: PlateConfiguration;
  setConfig: React.Dispatch<React.SetStateAction<PlateConfiguration>>;
  items: CartItem[];
  editingItemId: string | null;
  totalQuantity: number;
  editorRevision: number;
  orderNotes: string;
  setOrderNotes: (value: string) => void;
  customer: CustomerDetails;
  setCustomer: React.Dispatch<React.SetStateAction<CustomerDetails>>;
  cartOpen: boolean;
  setCartOpen: React.Dispatch<React.SetStateAction<boolean>>;
  uploadedLogoFile: File | null;
  setUploadedLogoFile: React.Dispatch<React.SetStateAction<File | null>>;
  artworkFiles: Record<string, File>;
  setArtworkFileForItem: (itemId: string, file: File | null) => void;
  selectProduct: (productId: string) => void;
  addOrUpdateCartItem: (config: PlateConfiguration) => boolean;
  editCartItem: (itemId: string) => void;
  removeCartItem: (itemId: string) => void;
  setItemQuantity: (itemId: string, quantity: number) => void;
  beginNewPlate: (productId?: string) => void;
  rememberCheckoutCart: (reference: string, items: CartItem[]) => void;
  completePaidCheckout: (reference: string) => void;
  resetOrder: () => void;
  pricing: PriceCatalog;
  pricingReady: boolean;
  pricesChanged: boolean;
  acceptCurrentPrices: () => void;
  refreshPricing: () => Promise<void>;
};

const OrderFlowContext = createContext<OrderFlowContextValue | null>(null);

export function OrderFlowProvider({ children }: { children: React.ReactNode }) {
  const draft = useSyncExternalStore(subscribeToOrderDraft, getOrderDraftSnapshot, getOrderDraftServerSnapshot);
  const [customer, setCustomer] = useState(defaultCustomer);
  const [cartOpen, setCartOpen] = useState(false);
  const [uploadedLogoFile, setUploadedLogoFile] = useState<File | null>(null);
  const [artworkFiles, setArtworkFiles] = useState<Record<string, File>>({});
  const [editorRevision, setEditorRevision] = useState(0);
  const [pricing, setPricing] = useState<PriceCatalog>(DEFAULT_PRICE_CATALOG);
  const [pricingReady, setPricingReady] = useState(false);
  const refreshPricing = useCallback(async () => {
    const response = await fetch("/api/v1/pricing", { cache: "no-store" });
    const payload = await response.json() as ApiEnvelope<PriceCatalog>;
    if (!response.ok || !payload.data) { setPricingReady(false); return; }
    setPricing(payload.data);
    setPricingReady(true);
  }, []);
  useEffect(() => {
    void refreshPricing();
    const onFocus = () => { void refreshPricing(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshPricing]);
  const pricesChanged = draft.items.some((item) => item.priceRevision !== pricing.revision);
  const acceptCurrentPrices = useCallback(() => {
    updateOrderDraft((current) => ({ ...current, items: current.items.map((item) => ({ ...item, priceRevision: pricing.revision })) }));
  }, [pricing.revision]);

  const setConfig = useCallback<React.Dispatch<React.SetStateAction<PlateConfiguration>>>((action) => {
    updateOrderDraft((current) => ({
      ...current,
      activeConfig: typeof action === "function" ? action(current.activeConfig) : action,
    }));
  }, []);

  const setOrderNotes = useCallback((value: string) => {
    updateOrderDraft((current) => ({ ...current, orderNotes: value.slice(0, 1000) }));
  }, []);

  const selectProduct = useCallback((productId: string) => {
    let changed = false;
    updateOrderDraft((current) => {
      if (current.activeConfig.productId === productId) return current;
      changed = true;
      return { ...current, activeConfig: createDefaultConfiguration(productId, current.activeConfig.registration) };
    });
    if (changed) {
      setEditorRevision((current) => current + 1);
      setUploadedLogoFile(null);
    }
  }, []);

  const addOrUpdateCartItem = useCallback((config: PlateConfiguration) => {
    let accepted = false;
    let targetId = "";
    updateOrderDraft((current) => {
      const existing = current.editingItemId ? current.items.find((item) => item.id === current.editingItemId) : null;
      const quantity = existing?.quantity ?? 1;
      const quantityWithoutExisting = getCartQuantity(current.items) - (existing?.quantity ?? 0);
      if (quantityWithoutExisting + quantity > 20) return current;
      accepted = true;
      targetId = existing?.id ?? crypto.randomUUID();
      const item: CartItem = { id: targetId, config, quantity, priceRevision: pricing.revision };
      return {
        ...current,
        activeConfig: config,
        editingItemId: null,
        items: existing ? current.items.map((entry) => entry.id === existing.id ? item : entry) : [...current.items, item],
      };
    });
    if (accepted && targetId) {
      setArtworkFiles((current) => {
        const next = { ...current };
        if (config.logo === "Other Logo" && uploadedLogoFile) next[targetId] = uploadedLogoFile;
        else delete next[targetId];
        return next;
      });
    }
    return accepted;
  }, [uploadedLogoFile, pricing.revision]);

  const editCartItem = useCallback((itemId: string) => {
    let found = false;
    updateOrderDraft((current) => {
      const item = current.items.find((entry) => entry.id === itemId);
      found = Boolean(item);
      return item ? { ...current, activeConfig: item.config, editingItemId: itemId } : current;
    });
    if (found) setEditorRevision((current) => current + 1);
    setUploadedLogoFile(artworkFiles[itemId] ?? null);
    setCartOpen(false);
  }, [artworkFiles]);

  const removeCartItem = useCallback((itemId: string) => {
    updateOrderDraft((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== itemId),
      editingItemId: current.editingItemId === itemId ? null : current.editingItemId,
    }));
    setArtworkFiles((current) => {
      const next = { ...current };
      delete next[itemId];
      return next;
    });
  }, []);

  const setItemQuantity = useCallback((itemId: string, quantity: number) => {
    updateOrderDraft((current) => {
      const currentItem = current.items.find((item) => item.id === itemId);
      if (!currentItem) return current;
      const otherQuantity = getCartQuantity(current.items) - currentItem.quantity;
      const nextQuantity = Math.max(1, Math.min(quantity, 20 - otherQuantity));
      return { ...current, items: current.items.map((item) => item.id === itemId ? { ...item, quantity: nextQuantity } : item) };
    });
  }, []);

  const beginNewPlate = useCallback((productId = "hand-crafted-show-plate") => {
    updateOrderDraft((current) => ({ ...current, activeConfig: createDefaultConfiguration(productId), editingItemId: null }));
    setUploadedLogoFile(null);
    setCartOpen(false);
    setEditorRevision((current) => current + 1);
  }, []);

  const setArtworkFileForItem = useCallback((itemId: string, file: File | null) => {
    setArtworkFiles((current) => {
      const next = { ...current };
      if (file) next[itemId] = file;
      else delete next[itemId];
      return next;
    });
  }, []);

  const rememberCheckoutCart = useCallback((reference: string, items: CartItem[]) => {
    try {
      window.sessionStorage.setItem(CHECKOUT_CART_KEY, JSON.stringify({ reference, items }));
    } catch {
      // Storage may be disabled; checkout must still proceed.
    }
  }, []);

  const completePaidCheckout = useCallback((reference: string) => {
    let saved: string | null;
    try {
      saved = window.sessionStorage.getItem(CHECKOUT_CART_KEY);
    } catch {
      return;
    }
    if (!saved) return;
    let checkout: { reference: string; items: CartItem[] };
    try {
      checkout = JSON.parse(saved);
    } catch {
      window.sessionStorage.removeItem(CHECKOUT_CART_KEY);
      return;
    }
    if (!checkout || checkout.reference !== reference || !Array.isArray(checkout.items)) return;
    window.sessionStorage.removeItem(CHECKOUT_CART_KEY);
    const completedIds = matchingCheckoutItemIds(getOrderDraftSnapshot().items, checkout.items);
    if (!completedIds.length) return;
    const ids = new Set(completedIds);
    updateOrderDraft((current) => ({
      ...current,
      items: current.items.filter((item) => !ids.has(item.id)),
      editingItemId: current.editingItemId && ids.has(current.editingItemId) ? null : current.editingItemId,
    }));
    setArtworkFiles((current) => Object.fromEntries(Object.entries(current).filter(([itemId]) => !ids.has(itemId))));
    setCartOpen(false);
  }, []);

  const resetOrder = useCallback(() => {
    try { window.sessionStorage.removeItem(CHECKOUT_CART_KEY); } catch { /* Storage may be disabled. */ }
    clearOrderDraft();
    setCustomer(defaultCustomer);
    setUploadedLogoFile(null);
    setArtworkFiles({});
  }, []);

  const value = useMemo<OrderFlowContextValue>(() => ({
    config: draft.activeConfig, setConfig, items: draft.items, editingItemId: draft.editingItemId, editorRevision,
    totalQuantity: getCartQuantity(draft.items), orderNotes: draft.orderNotes, setOrderNotes,
    customer, setCustomer, cartOpen, setCartOpen, uploadedLogoFile, setUploadedLogoFile,
    artworkFiles, setArtworkFileForItem, selectProduct, addOrUpdateCartItem, editCartItem,
    removeCartItem, setItemQuantity, beginNewPlate, rememberCheckoutCart, completePaidCheckout, resetOrder,
    pricing, pricingReady, pricesChanged, acceptCurrentPrices, refreshPricing,
  }), [acceptCurrentPrices, addOrUpdateCartItem, artworkFiles, beginNewPlate, cartOpen, completePaidCheckout, customer, draft, editCartItem, editorRevision, pricesChanged, pricing, pricingReady, refreshPricing, rememberCheckoutCart, removeCartItem, resetOrder, selectProduct, setArtworkFileForItem, setConfig, setItemQuantity, setOrderNotes, uploadedLogoFile]);

  return <OrderFlowContext.Provider value={value}>{children}</OrderFlowContext.Provider>;
}

export function useOrderFlow(): OrderFlowContextValue {
  const context = useContext(OrderFlowContext);
  if (!context) throw new Error("useOrderFlow must be used inside OrderFlowProvider");
  return context;
}
