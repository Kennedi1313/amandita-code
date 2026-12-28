const pendingCheckoutKey = "pendingCheckoutCart";

export function rememberCheckoutCart(saleId: number, cartDetails: object) {
  try {
    localStorage.setItem(pendingCheckoutKey, JSON.stringify({ saleId, cartDetails }));
  } catch {
    // Payment can proceed even if this browser cannot remember the cart.
  }
}

export function forgetCheckoutCart() {
  try {
    localStorage.removeItem(pendingCheckoutKey);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function consumeCheckoutCart(saleId: string, cartDetails: object) {
  try {
    const pending = JSON.parse(localStorage.getItem(pendingCheckoutKey) || "null");
    if (!pending || String(pending.saleId) !== saleId) return false;

    localStorage.removeItem(pendingCheckoutKey);
    return JSON.stringify(pending.cartDetails) === JSON.stringify(cartDetails);
  } catch {
    return false;
  }
}
