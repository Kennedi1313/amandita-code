import assert from "node:assert/strict";

const [base, first, second] = process.argv.slice(2);
const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
assert(
  base?.includes(".") && base.split(".").every((part) => label.test(part)) &&
    [first, second].every((name) => name && label.test(name)) && first !== second,
  "Uso: node ops/check-stage.mjs dominio.base loja-um loja-dois",
);

async function request(url, headers = {}) {
  const response = await fetch(url, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(150000),
  });
  assert.equal(response.status, 200, url);
  return response;
}

for (const host of [base, "admin." + base, first + "." + base, second + "." + base]) {
  const page = await request("https://" + host + "/");
  assert.match(page.headers.get("content-type") || "", /text\/html/i, host);
  await page.body.cancel();
  console.log("HTTPS OK", host);
}

const endpoint = "https://api." + base + "/api/v1/store/info";
for (const name of [first, second, first]) {
  const domain = name + "." + base;
  const origin = "https://" + domain;
  const response = await request(endpoint, {
    Origin: origin,
    "X-Store-Domain": domain,
  });
  const store = await response.json();
  assert.equal(store.domain, domain, "A API respondeu com outra loja");
  assert.equal(response.headers.get("access-control-allow-origin"), origin, "CORS");
  console.log("Loja e origem conferidas", domain);
}
