/**
 * Clarity custom events. Purchase is sent only after an order exists.
 * Opening or closing Razorpay is not a purchase.
 */

function callClarity(method, ...args) {
  if (typeof window === "undefined") return;
  const fn = window.clarity;
  if (typeof fn !== "function") return;
  try {
    fn(method, ...args);
  } catch {
    /* ignore */
  }
}

export function clarityEvent(name) {
  if (!name) return;
  callClarity("event", name);
}

export function clarityTag(key, value) {
  if (!key || value == null || value === "") return;
  callClarity("set", String(key), String(value));
}

/** Real order only. Call this after the store returns an order number. */
export function trackClarityPurchase({ orderNumber, value, paymentMethod } = {}) {
  if (!orderNumber) return;
  clarityTag("order_status", "placed");
  clarityTag("order_number", orderNumber);
  if (value != null) clarityTag("purchase_value", String(Math.round(Number(value) || 0)));
  if (paymentMethod) clarityTag("payment_method", String(paymentMethod));
  clarityEvent("order_placed");
  callClarity("upgrade", "order_placed");
}

/** Razorpay opened and closed, or payment failed. No order was placed. */
export function trackClarityPaymentAbandoned(reason = "dismissed") {
  clarityTag("order_status", "not_placed");
  clarityTag("payment_result", String(reason));
  clarityEvent("payment_abandoned");
}
