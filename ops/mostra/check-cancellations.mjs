// Read-only authenticated verification for the two Sete Doces sandbox fixtures.
// Login is the only POST. No provider credentials or customer fields are printed.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = "https://api.mostradigital.com.br/api/v1";
const accounts = JSON.parse(
  await readFile(
    new URL("../../.env.mostra-test.json", import.meta.url),
    "utf8",
  ),
);

async function client(subdomain) {
  const account = accounts.find((row) => row.subdomain === subdomain);
  const login = await fetch(api + "/auth/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: account.email,
      password: account.password,
    }),
    redirect: "error",
  });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  return async function get(path) {
    const res = await fetch(api + path, {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(150000),
      redirect: "error",
    });
    assert.equal(res.status, 200);
    return res.json();
  };
}

const [store, other] = await Promise.all(["setedoces", "amandita"].map(client));
const [sales, outside, product] = await Promise.all([
  store("/products/sales/search"),
  other("/products/sales/search"),
  store("/products/3"),
]);
const find = (id) => sales.content.find((item) => item.id === id);
assert.equal(find(4)?.status, "ENTREGUE");
// #6 was already shipped when testing resumed. Keep it in the baseline.
assert.ok(["ENVIADO", "ENTREGUE"].includes(find(6)?.status));
const orders = [find(5), find(7)];
for (const sale of orders) {
  assert.equal(sale.storeId, 3);
  assert.equal(sale.totalPrice, 4266);
  assert.equal(sale.shippingFee, 3066);
  assert.equal(sale.paymentMethod, "MERCADO_PAGO");
  assert.equal(sale.shippingMethod, "melhor_envio:1");
  assert.ok(!outside.content.some((row) => row.id === sale.id));
  console.log({
    id: sale.id,
    status: sale.status,
    label: sale.cancellationLabel,
    refund: sale.cancellationRefund,
    restock: sale.cancellationRestock,
  });
}
console.log("Estoque", product.quantity);
const restored = orders.filter(
  (sale) => sale.cancellationRefund === "REFUNDED",
).length;
assert.equal(product.quantity, 196 + restored);
assert.equal(
  Number(product.variations.find((v) => v.id === 1).quantity),
  96 + restored,
);
assert.equal(Number(product.variations.find((v) => v.id === 2).quantity), 100);
for (const sale of orders) {
  assert.equal(sale.status, "CANCELADO");
  assert.equal(sale.cancellationRestock, true);
  assert.equal(sale.cancellationRefund, "REFUNDED");
}
assert.equal(find(5).cancellationLabel, "NONE");
assert.equal(find(7).sandboxTracking, true);
assert.equal(find(7).cancellationLabel, "CANCELED");
console.log("OK pedidos, reposição, isolamento e etiqueta cancelada");
