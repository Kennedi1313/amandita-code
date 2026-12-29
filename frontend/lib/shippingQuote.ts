// Keep displayed prices in sync with the amount signed for checkout.
type Quote = {
  id?: number;
  error?: unknown;
  price?: string | number;
  custom_price?: string | number;
  kiziQuoteToken?: string;
};

export function quoteCents(quote: Quote) {
  const raw = quote.custom_price ?? quote.price;
  if (raw == null || String(raw).trim() === "") return Number.NaN;
  return Math.round(Number(String(raw).replace(",", ".")) * 100);
}

export function isAvailableQuote(quote: Quote) {
  const cents = quoteCents(quote);
  return Boolean(
    !quote.error &&
    quote.id &&
    quote.kiziQuoteToken &&
    Number.isSafeInteger(cents) &&
    cents >= 0,
  );
}
