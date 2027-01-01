import assert from "node:assert/strict";
import test from "node:test";
import router from "./router.mjs";

const base = "mostradigital.com.br";
const route = (host, path = "/") =>
  router.fetch(new Request("https://" + host + path));

test("Encaminha somente aos serviços conhecidos e mantém o domínio original", async (t) => {
  t.mock.method(globalThis, "fetch", async (request) =>
    Response.json({
      target: request.url,
      host: request.headers.get("X-Mostra-Host"),
    }),
  );
  for (const [host, path, service, expected] of [
    [base, "/login", "portal", "/"],
    ["admin." + base, "/dashboard/products", "admin", "/"],
    ["api." + base, "/api/v1/store/info", "api", "/api/v1/store/info"],
    ["amandita." + base, "/details/1", "frontend", "/details/1"],
    ["setedoces." + base, "/cart", "frontend", "/cart"],
  ]) {
    const response = await route(host, path);
    assert.deepEqual(await response.json(), {
      target: "https://mostradigital-" + service + ".onrender.com" + expected,
      host,
    });
    assert.match(response.headers.get("X-Robots-Tag"), /noindex/);
  }
  assert.equal((await route("example.org")).status, 404);
  assert.equal((await route("api." + base, "/actuator/health")).status, 404);
  assert.equal((await route("www." + base)).status, 308);
});

test("Novas lojas não precisam de rotas individuais", async (t) => {
  t.mock.method(globalThis, "fetch", async (request) =>
    Response.json({ url: request.url, store: request.headers.get("X-Mostra-Host") }),
  );
  const shop = "nova-loja." + base;
  const response = await route(shop, "/cart");
  assert.deepEqual(await response.json(), {
    url: "https://mostradigital-frontend.onrender.com/cart",
    store: shop,
  });
  for (const name of ["boram", "painel"]) {
    const host = name + "." + base;
    const legacy = await route(host);
    assert.equal((await legacy.json()).url, "https://" + host + "/");
  }
});
