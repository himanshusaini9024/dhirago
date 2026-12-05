export const CHECKOUT_DRAWER_EVENT = "dhirago:checkout-drawer";

export function openCheckoutDrawer() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(CHECKOUT_DRAWER_EVENT, { detail: { open: true } }),
  );
}

export function closeCheckoutDrawer() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(CHECKOUT_DRAWER_EVENT, { detail: { open: false } }),
  );
}
