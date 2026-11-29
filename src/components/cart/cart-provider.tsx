"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from "react";
import { cartStore, type CartItem } from "./cart-store";

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  isOpen: boolean;
  open: () => void;
  close: () => void;
  addItem: (item: Omit<CartItem, "key" | "quantity">, quantity?: number) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getServerSnapshot);
  const [isOpen, setIsOpen] = useState(false);

  const addItem = useCallback<CartContextValue["addItem"]>((item, quantity = 1) => {
    const key = `${item.productId}:${item.variationId}`;
    const current = cartStore.getSnapshot();
    const existing = current.find((i) => i.key === key);
    const next = existing
      ? current.map((i) =>
          i.key === key ? { ...i, ...item, quantity: Math.min(i.quantity + quantity, item.maxQuantity) } : i,
        )
      : [...current, { ...item, key, quantity: Math.min(quantity, item.maxQuantity) }];
    cartStore.set(next);
    setIsOpen(true);
  }, []);

  const updateQuantity = useCallback((key: string, quantity: number) => {
    const current = cartStore.getSnapshot();
    cartStore.set(
      quantity <= 0
        ? current.filter((i) => i.key !== key)
        : current.map((i) => (i.key === key ? { ...i, quantity: Math.min(quantity, i.maxQuantity) } : i)),
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    cartStore.set(cartStore.getSnapshot().filter((i) => i.key !== key));
  }, []);

  const clear = useCallback(() => cartStore.set([]), []);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      subtotal: Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100,
      isOpen,
      open,
      close,
      addItem,
      updateQuantity,
      removeItem,
      clear,
    }),
    [items, isOpen, open, close, addItem, updateQuantity, removeItem, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
