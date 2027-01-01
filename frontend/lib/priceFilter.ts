export type PriceRange = { minPrice: number | null; maxPrice: number | null };

export function centsToPrice(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function priceToCents(raw: string): number | null {
  const value = raw.trim().replace(/^R\$\s*/i, "");
  const grouped = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value);
  if (!grouped && !/^\d+([,.]\d{1,2})?$/.test(value)) return null;
  const decimal = grouped ? value.replace(/\./g, "") : value;
  const cents = Math.round(Number(decimal.replace(",", ".")) * 100);
  return cents <= 2147483647 ? cents : null;
}

export function priceError(min: string, max: string) {
  const low = priceToCents(min);
  const high = priceToCents(max);
  if ((min.trim() && low === null) || (max.trim() && high === null))
    return "Use um valor entre R$ 0 e R$ 21.474.836,47, como 29,90.";
  if (low !== null && high !== null && high < low)
    return "O preço máximo precisa ser igual ou maior que o mínimo.";
  return "";
}
