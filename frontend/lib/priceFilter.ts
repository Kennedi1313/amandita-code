// Whole reais near zero, wider steps for larger purchases. Text fields
// allow exact cents and prices above the last slider mark.
export const priceSteps = [
  ...Array.from({ length: 101 }, (_, i) => i),
  ...Array.from({ length: 80 }, (_, i) => 105 + i * 5),
  ...Array.from({ length: 50 }, (_, i) => 510 + i * 10),
  ...Array.from({ length: 40 }, (_, i) => 1050 + i * 50),
  ...Array.from({ length: 20 }, (_, i) => 3100 + i * 100),
];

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
