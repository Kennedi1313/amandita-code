// The API rounds each discounted unit to whole cents before multiplying.
export const priceToCents = (price: string | number) => {
  const normalized = String(price || "0")
    .replace(/\./g, "")
    .replace(",", ".");
  return Math.round(Number(normalized) * 100) || 0;
};

export function linePrice(item: {
  price: number | string;
  promo?: number | null;
  quantity: number;
}) {
  const unit = priceToCents(item.price);
  const discount = Math.max(0, Number(item.promo || 0));
  return Math.round((unit * (100 - discount)) / 100) * item.quantity;
}
