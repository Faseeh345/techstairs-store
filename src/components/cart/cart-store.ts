export interface CartItem {
  key: string;
  productId: number;
  variationId: number;
  slug: string;
  name: string;
  variantLabel: string;
  sku: string;
  category: string;
  color: string;
  /** Display-only; the server re-prices every line at checkout. */
  price: number;
  quantity: number;
  maxQuantity: number;
}

const STORAGE_KEY = "techstairs-cart-v1";
const EMPTY: CartItem[] = [];

let items: CartItem[] = EMPTY;
let hydrated = false;
const listeners = new Set<() => void>();

function readStorage(): CartItem[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((i) => i && typeof i.key === "string") : EMPTY;
  } catch {
    return EMPTY;
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

export const cartStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        items = readStorage();
        emit();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  },
  getSnapshot(): CartItem[] {
    if (!hydrated && typeof window !== "undefined") {
      items = readStorage();
      hydrated = true;
    }
    return items;
  },
  getServerSnapshot(): CartItem[] {
    return EMPTY;
  },
  set(next: CartItem[]) {
    items = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage may be full or blocked (private mode); the in-memory cart still works.
    }
    emit();
  },
};
