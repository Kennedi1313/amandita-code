// Map iteration keeps the first price/discount pair when frequencies tie.
export function mergeVariations(rows, indexes) {
  const offers = new Map();
  let quantity = 0;
  for (const index of indexes) {
    const row = rows[index];
    const key = JSON.stringify([row.price, Number(row.promo || 0)]);
    if (!offers.has(key)) offers.set(key, { index, count: 0 });
    offers.get(key).count++;
    quantity += Number(row.quantity || 0);
  }
  const winner = [...offers.values()].reduce((best, offer) =>
    offer.count > best.count ? offer : best,
  );
  return { index: winner.index, quantity: String(quantity) };
}
