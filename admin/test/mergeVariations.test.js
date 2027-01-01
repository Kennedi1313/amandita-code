import assert from "node:assert/strict";
import test from "node:test";
import { mergeVariations } from "../src/components/product/mergeVariations.js";

const rows = [
  { price: "30,00", promo: 10, quantity: "2" },
  { price: "40,00", promo: 0, quantity: "3" },
  { price: "40,00", promo: "0", quantity: "5" },
  { price: "40,00", promo: 15, quantity: "9" },
];

test("combines only matching stock and keeps the most frequent offer", () => {
  assert.deepEqual(mergeVariations(rows, [0, 1, 2]), { index: 1, quantity: "10" });
});

test("ties keep the first actual price and promotion pair", () => {
  assert.deepEqual(mergeVariations(rows, [0, 1, 3]), { index: 0, quantity: "14" });
});
