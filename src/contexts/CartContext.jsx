import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { useStore } from './StoreContext';

const CART_STORAGE_KEY = 'literates_cart_v1';
const CartContext = createContext(null);

function makeLineId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readStoredCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Shopping cart context.
 * IMPORTANT:
 * - Every customized product configuration is stored as its OWN unique line item (`lineId`).
 *   Two orders of the same product with different photos or names are NEVER merged.
 * - Totals computed here are strictly for display; the backend ALWAYS recalculates
 *   authoritative prices, shipping, and payable amounts in integer paise.
 */
export function CartProvider({ children }) {
  const { settings } = useStore();
  const [items, setItems] = useState(readStoredCart);

  useEffect(() => {
    try {
      // Do not persist temporary blob: preview URLs across reloads
      const serializable = items.map((item) => ({
        ...item,
        photoPreviewUrl: item.photoPreviewUrl?.startsWith('blob:') ? null : item.photoPreviewUrl,
      }));
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  const addItem = useCallback(
    ({
      productId,
      slug,
      name,
      image,
      variantId = null,
      variantName = '',
      unitPrice,
      originalPrice,
      quantity = 1,
      customizationData = {},
      uploadedImageReference = null,
      uploadedFileName = '',
      photoPreviewUrl = null,
    }) => {
      const lineId = makeLineId();
      const newItem = {
        lineId,
        productId,
        slug,
        name,
        image,
        variantId,
        variantName,
        unitPrice: Number(unitPrice) || 0,
        originalPrice: Number(originalPrice) || Number(unitPrice) || 0,
        quantity: Math.max(1, Math.min(50, Number(quantity) || 1)),
        customizationData: { ...customizationData },
        uploadedImageReference: uploadedImageReference || null,
        uploadedFileName: uploadedFileName || '',
        photoPreviewUrl: photoPreviewUrl || null,
        addedAt: new Date().toISOString(),
      };
      setItems((prev) => [newItem, ...prev]);
      return lineId;
    },
    []
  );

  const updateQuantity = useCallback((lineId, nextQty) => {
    const qty = Math.max(1, Math.min(50, Number(nextQty) || 1));
    setItems((prev) => prev.map((item) => (item.lineId === lineId ? { ...item, quantity: qty } : item)));
  }, []);

  const removeItem = useCallback((lineId) => {
    setItems((prev) => prev.filter((item) => item.lineId !== lineId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const flatShipping = Number.isInteger(settings?.flat_shipping_amount) ? settings.flat_shipping_amount : 9900;
    const freeThreshold = Number.isInteger(settings?.free_shipping_threshold) ? settings.free_shipping_threshold : 149900;
    const shippingAmount = items.length === 0
      ? 0
      : freeThreshold > 0 && subtotal >= freeThreshold
      ? 0
      : flatShipping;
    const amountToFreeShipping = items.length === 0 ? freeThreshold : Math.max(0, freeThreshold - subtotal);
    const totalAmount = subtotal + shippingAmount;

    return {
      subtotal,
      shippingAmount,
      totalAmount,
      itemCount,
      freeThreshold,
      amountToFreeShipping,
    };
  }, [items, settings]);

  return (
    <CartContext.Provider
      value={{
        items,
        ...totals,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
