/**
 * shopStore — vitrin modalı açık/kapalı durumu (K16: her yerden tek tıkla erişim).
 * Basit harici store: `useSyncExternalStore` ile okunur.
 */
let open = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const fn of listeners) fn();
}

export function isCoinShopOpen(): boolean {
  return open;
}

export function openCoinShop(): void {
  if (open) return;
  open = true;
  emit();
}

export function closeCoinShop(): void {
  if (!open) return;
  open = false;
  emit();
}

export function subscribeCoinShop(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
