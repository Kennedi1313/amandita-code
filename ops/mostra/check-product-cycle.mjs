// Writes only new, zero-stock demo products on the two fixed stage stores.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const root = "https://api.mostradigital.com.br/api/v1";
const admin = "https://admin.mostradigital.com.br";
const credentials = JSON.parse(await readFile(new URL("../../.env.mostra-test.json", import.meta.url)));

async function api(path, options, expected = 200) {
  const res = await fetch(root + path, {
    redirect: "error",
    signal: AbortSignal.timeout(150000),
    ...options,
  });
  assert.equal(res.status, expected, path + " HTTP " + res.status);
  return res;
}

async function run(slug) {
  const account = credentials.find((entry) => entry.subdomain === slug);
  const domain = slug + ".mostradigital.com.br";
  const customer = { "X-Store-Domain": domain, Origin: "https://" + domain };
  const res = await api("/auth/admin/login", {
    method: "POST",
    headers: { Origin: admin, "Content-Type": "application/json" },
    body: JSON.stringify({ username: account.email, password: account.password }),
  });
  const { token } = await res.json();
  const headers = { Origin: admin, Authorization: "Bearer " + token };
  const settings = await (await api("/store/settings", { headers })).json();
  assert.equal(settings.domain, domain);
  const name = "Demonstração temporária " + randomUUID().slice(0, 8);
  const data = {
    name, description: "Teste automatizado. Sem estoque.", price: "12,34",
    category: "produtos", quantity: 0, promo: 0, productType: "simple", variations: [],
  };
  const bytes = await readFile(new URL("./photos/" + slug + ".jpg", import.meta.url));
  function form(details, upload = true) {
    const body = new FormData();
    body.append("product", new Blob([JSON.stringify(details)], { type: "application/json" }));
    if (upload) body.append("files", new Blob([bytes], { type: "image/jpeg" }), "produto.jpg");
    return body;
  }

  const created = await api("/products/with-images", {
    method: "POST", headers, body: form(data),
  }, 201);
  const id = await created.json();
  assert(Number.isInteger(id) && id > 3);
  const path = "/products/" + id;
  const image = path + "/profile-image";
  const read = async () => (await api(path, { headers })).json();
  const publish = async (published) => api(path + "/publication", {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ published }),
  });
  const original = await read();
  assert.equal(original.name, name);
  console.log(slug, id, "criado");
  try {
    assert(original.profileImageId);
    const first = await api(image, { headers: customer });
    assert((await first.arrayBuffer()).byteLength > 1000);
    await publish(false);
    await api(path, { headers: customer }, 404);
    await api(image, { headers: customer }, 404);
    await api(image, { headers });
    console.log(slug, "pausa e foto privada OK");
    await api(path, {
      method: "PUT", headers,
      body: form({ ...data, price: "19,90", imagesToDelete: [original.profileImageId] }),
    });
    const updated = await read();
    assert.notEqual(updated.profileImageId, original.profileImageId);
    assert.equal(updated.imagesIds.length, 1);
    assert.equal(updated.price, "19,90");
    await publish(true);
    await api(image + "?imageId=" + original.profileImageId, { headers: customer }, 404);
    const published = await api(image, { headers: customer });
    assert((await published.arrayBuffer()).byteLength > 1000);
    console.log(slug, "troca de foto, edição e republicação OK");
  } finally {
    const current = await read();
    assert.equal(current.name, name);
    await api(path, {
      method: "PUT", headers, body: form({ ...data, imagesToDelete: current.imagesIds }, false),
    });
    await api(path, { method: "DELETE", headers });
    await api(path, { headers: customer }, 404);
    console.log(slug, "limpeza OK");
  }
}

if (process.argv[2] !== "--stage-write") {
  throw new Error("Use --stage-write para testar produtos temporários no stage.");
}
for (const slug of ["amandita", "setedoces"]) await run(slug);
