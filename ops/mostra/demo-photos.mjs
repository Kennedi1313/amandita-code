import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const base = "mostradigital.com.br";
const api = "https://api." + base + "/api/v1";
const admin = "https://admin." + base;
const accounts = JSON.parse(await readFile(new URL("../../.env.mostra-test.json", import.meta.url)));
const ledger = new URL("../../.env.mostra-photo-ids.json", import.meta.url);
const saved = JSON.parse(await readFile(ledger).catch((err) => {
  if (err.code === "ENOENT") return "{}";
  throw err;
}));

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(150000),
  });
  assert(response.ok, new URL(url).pathname + " HTTP " + response.status);
  return response;
}

async function inspect(slug, id, expectedName, other) {
  const account = accounts.find((entry) => entry.subdomain === slug);
  const login = await request(api + "/auth/admin/login", {
    method: "POST",
    headers: { Origin: admin, "Content-Type": "application/json" },
    body: JSON.stringify({ username: account.email, password: account.password }),
  });
  const { token } = await login.json();
  assert(token);
  const headers = { Origin: admin, Authorization: "Bearer " + token };
  const domain = slug + "." + base;
  const product = api + "/products/" + id;
  const read = async () => (await request(product, { headers })).json();
  const before = await read();
  assert.equal(before.name, expectedName);
  const photo = product + "/profile-image";
  const publicPhoto = photo + "?storeDomain=" + domain;
  let upload = !before.profileImageId && !before.imagesIds?.length;
  if (!upload && process.argv.includes("--restore")) {
    const old = await fetch(publicPhoto);
    await old.body?.cancel();
    if ([404, 500].includes(old.status)) {
      assert.equal(before.profileImageId, saved[slug]);
      assert.deepEqual(before.imagesIds, [saved[slug]]);
      assert(!before.variations?.length);
      upload = true;
    }
  }
  if (upload) {
    const form = new FormData();
    const replace = Boolean(before.profileImageId);
    if (replace) {
      const update = { ...before, imagesToDelete: [saved[slug]], variations: null };
      delete update.originalPrice;
      form.append("product", new Blob([JSON.stringify(update)], { type: "application/json" }));
    }
    const bytes = await readFile(new URL("./photos/" + slug + ".jpg", import.meta.url));
    form.append(replace ? "files" : "file", new Blob([bytes], { type: "image/jpeg" }), slug + ".jpg");
    await request(replace ? product : photo, {
      method: replace ? "PUT" : "POST",
      headers,
      body: form,
    });
  }
  const after = await read();
  assert(after.profileImageId);
  assert.equal(after.quantity, before.quantity);
  assert.equal(after.price, before.price);
  if (upload) {
    saved[slug] = after.profileImageId;
    await writeFile(ledger, JSON.stringify(saved), { mode: 0o600 });
  }
  const gallery = await (await request(product + "/images?storeDomain=" + domain)).json();
  const image = gallery.find((entry) => entry.id === after.profileImageId);
  assert(image && image.url.startsWith(photo + "?"));
  const digests = new Set();
  for (const [url, options] of [[publicPhoto, {}], [image.url, {}], [photo, { headers }]]) {
    const result = await request(url, options);
    assert.match(result.headers.get("content-type"), /^image\/jpeg/);
    const bytes = Buffer.from(await result.arrayBuffer());
    assert(bytes.length > 1000 && bytes.readUInt16BE() === 0xffd8);
    digests.add(createHash("sha256").update(bytes).digest("hex"));
  }
  assert.equal(digests.size, 1);
  const foreign = await fetch(photo + "?storeDomain=" + other + "." + base);
  assert.equal(foreign.status, 404);
  console.log(slug, upload ? "upload OK" : "foto já cadastrada", "painel, capa, galeria e isolamento OK");
  return [...digests][0];
}

const a = await inspect("amandita", 1, "Brinco de prata · Demonstração", "setedoces");
const b = await inspect("setedoces", 3, "Caixa de brigadeiros · Demonstração", "amandita");
assert.notEqual(a, b);
