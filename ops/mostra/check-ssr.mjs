import assert from "node:assert/strict";

const local = process.argv.includes("--local");
const cases = [
  ["amandita", 1, "produtos"],
  ["setedoces", 3, "doces"],
];
for (const [shop, id, category] of cases) {
  const host = shop + ".mostradigital.com.br";
  const base = local ? "http://127.0.0.1:3187" : "https://" + host;
  const paths = ["/", "/products/" + category, "/details/" + id];
  if (id === 3) paths.push("/products/promo");
  paths.push("/details/" + (4 - id));
  for (const path of paths) {
    const response = await fetch(base + path, {
      headers: local ? { "X-Mostra-Host": host } : {},
    });
    const html = await response.text();
    const body =
      html
        .split("<body")[1]
        ?.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "") || "";
    const visible = body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    console.log(shop, path, response.status, visible.slice(0, 115));
    if (path === paths.at(-1)) {
      assert.equal(response.status, 404);
      continue;
    }
    assert.equal(response.status, 200);
    assert.doesNotMatch(visible, /Abrindo a loja/i);
    assert.match(visible, /R\$/);
    assert.match(body, /<img /);
    if (path.startsWith("/details")) {
      assert.match(body, /<h1\b/);
      const data = html.match(
        /<script[^>]*application\/ld\+json[^>]*>(.*?)<\/script>/s,
      );
      assert.ok(JSON.parse(data[1]));
    } else {
      assert.ok(body.includes("/details/" + id));
    }
  }
}
