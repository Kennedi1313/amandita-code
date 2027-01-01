// Read-only checks apart from the sandbox quote. No order or label purchase.
import assert from "node:assert/strict";

const api = "https://api.mostradigital.com.br/api/v1";
const productId = 3;
const variationId = 1;

async function quote(store, zip, expectedStatus) {
  const domain = store + ".mostradigital.com.br";
  const response = await fetch(api + "/melhorenvio/quote", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Store-Domain": domain,
      Origin: "https://" + domain,
    },
    body: JSON.stringify({
      destinationZip: zip,
      items: [{ productId, variationId, quantity: 1 }],
    }),
    redirect: "error",
    signal: AbortSignal.timeout(150000),
  });
  assert.equal(response.status, expectedStatus, store + " HTTP " + response.status);
  if (expectedStatus === 200) return response.json();
  await response.body?.cancel();
}

const quotes = await quote("setedoces", "01001000", 200);
for (const service of ["PAC", "SEDEX"]) {
  const result = quotes.find((q) => q.name === service);
  assert(result && !result.error && result.kiziQuoteToken, service + " sem cotação assinada");
  const amount = Number(result.custom_price ?? result.price);
  assert(Number.isFinite(amount) && amount > 0);
  assert(result.delivery_time > 0);
  console.log(service, amount.toFixed(2), "BRL", result.delivery_time, "dias úteis");
}
for (const invalid of quotes.filter((q) => q.error)) {
  assert(!invalid.kiziQuoteToken, "Uma opção inválida recebeu autorização para checkout");
}
console.log("Somente as opções disponíveis têm autorização de frete.");
