import { createContext, useContext, useState, type ReactNode } from "react";
import { fertilizers, type Fertilizer } from "./mock-data";

type Line = { product: Fertilizer; qty: number };
type Cart = { lines: Line[]; add: (id: string, qty?: number) => void; remove: (id: string) => void; setQty: (id: string, qty: number) => void; clear: () => void; count: number; total: number };

const CartContext = createContext<Cart | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const add = (id: string, qty = 1) => {
    const product = fertilizers.find((f) => f.id === id);
    if (!product) return;
    setLines((prev) => {
      const found = prev.find((l) => l.product.id === id);
      if (found) return prev.map((l) => (l.product.id === id ? { ...l, qty: l.qty + qty } : l));
      return [...prev, { product, qty }];
    });
  };
  const remove = (id: string) => setLines((p) => p.filter((l) => l.product.id !== id));
  const setQty = (id: string, qty: number) => setLines((p) => p.map((l) => (l.product.id === id ? { ...l, qty: Math.max(1, qty) } : l)));
  const clear = () => setLines([]);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * l.product.price, 0);
  return <CartContext.Provider value={{ lines, add, remove, setQty, clear, count, total }}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
}
