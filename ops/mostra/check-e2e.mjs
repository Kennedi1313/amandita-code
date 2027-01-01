// Run with node ops/mostra/check-e2e.mjs. Only login uses POST.
import { readFile } from "node:fs/promises";

const base = "mostradigital.com.br";
const api = "https://api." + base + "/api/v1";
const admin = "https://admin." + base;
const shops = [
  { slug: "amandita", plan: "FREE" },
  { slug: "setedoces", plan: "COMPLETE" },
].map((shop) => ({ ...shop, domain: shop.slug + "." + base }));

let credentials;
try {
  credentials = JSON.parse(
    await readFile(
      new URL("../../.env.mostra-test.json", import.meta.url),
      "utf8",
    ),
  );
  if (!Array.isArray(credentials)) throw new Error();
} catch {
  console.error("Arquivo .env.mostra-test.json ausente ou inválido.");
  process.exit(1);
}

function check(condition, label) {
  if (!condition) {
    process.exitCode = 1;
    console.error("FALHA", label);
  }
}

async function request(url, headers = {}, body, expected = 200) {
  const path = new URL(url);
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers,
    body: body && JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(150000),
  });
  const label = path.host + path.pathname + " " + (headers.Origin || "");
  if (response.status !== expected) {
    check(false, label + " HTTP " + response.status + " esperado " + expected);
    throw new Error();
  }
  if (headers.Origin) {
    check(
      response.headers.get("access-control-allow-origin") === headers.Origin,
      label + " CORS",
    );
  }
  if (expected !== 200) return response.body?.cancel();
  if (url.startsWith(api)) return response.json();
  const html = await response.text();
  check(/<html\b/i.test(html), label + " HTML");
  return html;
}

async function catalog(headers) {
  const products = [];
  for (let page = 0; ; page++) {
    const data = await request(api + "/products?size=50&page=" + page, headers);
    products.push(...data.content);
    if (page + 1 >= data.totalPages) {
      check(
        products.length === data.totalElements,
        headers.Origin + " paginação",
      );
      return products;
    }
    if (!Number.isInteger(data.totalPages) || page >= 99) throw new Error();
  }
}

async function inspect(shop, other) {
  const { domain, slug, plan } = shop;
  const origin = "https://" + domain;
  const headers = { Origin: origin, "X-Store-Domain": domain };
  const user = credentials.find((item) => item.subdomain === slug);
  if (!user?.email || !user.password) throw new Error();
  await request(origin);
  const info = await request(api + "/store/info", headers);
  check(info.domain === domain && info.id > 0, slug + " identificação pública");
  check(info.plan === plan, slug + " plano público esperado " + plan);
  const products = await catalog(headers);
  check(
    products.length > 0 &&
      products.every((p) => p.id > 0 && p.published !== false),
    slug + " catálogo público",
  );

  const [demoId, cents] = slug === "amandita" ? [1, 5990] : [3, 1200];
  const sample = products.find((item) => item.id === demoId);
  if (sample?.category) {
    for (const [low, high, visible] of [
      [cents, cents, true],
      [0, cents - 1, false],
      [cents + 1, cents + 100, false],
      ...(slug === "setedoces" ? [
        [2280, 2280, true], // R$ 24 with 5% off
        [2400, 2400, false],
      ] : []),
    ]) {
      const params = new URLSearchParams({
        category: sample.category,
        minPrice: String(low),
        maxPrice: String(high),
      });
      const result = await request(api + "/products/by-category?" + params, headers);
      check(
        result.content.some((product) => product.id === demoId) === visible,
        slug + " faixa de preço em centavos " + low + " a " + high,
      );
    }
  } else {
    check(false, slug + " produto de demonstração com categoria");
  }

  const { token } = await request(
    api + "/auth/admin/login",
    { Origin: admin, "Content-Type": "application/json" },
    { username: user.email, password: user.password },
  );
  if (!token) throw new Error();
  // Authentication must take precedence over the conflicting storefront domain.
  const auth = {
    Origin: admin,
    Authorization: "Bearer " + token,
    "X-Store-Domain": other.domain,
  };
  const settings = await request(api + "/store/settings", auth);
  check(
    settings.domain === domain &&
      settings.id === info.id &&
      settings.name === info.name,
    slug + " configurações do lojista",
  );
  check(settings.plan === plan, slug + " plano do lojista esperado " + plan);
  const quote = (zip, subtotal, status = 200) =>
    request(
      api + "/store/shipping/quote?zip=" + zip + "&subtotal=" + subtotal,
      headers,
      undefined,
      status,
    );
  if (plan === "FREE") {
    await quote("01001000", 2400, 409);
  } else {
    check(settings.pickupEnabled && settings.localDeliveryEnabled, "retirada e entrega");
    const local = await quote("01001000", 2400);
    check(local.available && local.fee === 700, "taxa local");
    const free = await quote("01001000", 10000);
    check(free.available && free.fee === 0, "limite de frete grátis");
    const outside = await quote("20040002", 2400);
    check(
      outside.available === false && outside.distanceKm > 15,
      "bloqueio fora do raio de entrega",
    );
  }
  const inventory = await catalog(auth);
  check(
    products.every((p) =>
      inventory.some((item) => item.id === p.id && item.name === p.name),
    ),
    slug + " produtos do lojista",
  );
  const legacy = await request(api + "/products/no-store", auth);
  check(
    legacy.content.every((p) => inventory.some((own) => own.id === p.id)),
    slug + " catálogo legado limitado à loja",
  );
  const first = products[0];
  const product = await request(api + "/products/" + first.id, headers);
  const html = await request(origin + "/details/" + first.id);
  const props = JSON.parse(
    html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1],
  ).props.pageProps;
  check(
    [props, product].every((p) => p.id === first.id && p.name === first.name),
    slug + " detalhes na API e na vitrine",
  );
  console.log(
    slug,
    "login e consultas concluídos, produtos públicos:",
    products.length,
  );
  return { info, inventory, first, headers, auth, origin };
}

try {
  await Promise.all([
    request("https://" + base),
    request(admin + "/dashboard"),
  ]);
} catch {
  check(false, "HTTPS do portal ou painel");
}
const results = await Promise.all(
  shops.map(async (shop, i) => {
    try {
      return await inspect(shop, shops[1 - i]);
    } catch {
      // Never print exception messages, API bodies, credentials or headers.
      check(false, shop.slug + " consulta incompleta ou resposta inválida");
    }
  }),
);
if (results.every(Boolean)) {
  const [a, b] = results;
  check(a.info.id !== b.info.id, "identificadores das lojas");
  const ids = new Set(a.inventory.map((p) => p.id));
  check(!b.inventory.some((p) => ids.has(p.id)), "isolamento dos catálogos");
  for (const [i, shop] of results.entries()) {
    const id = results[1 - i].first.id;
    try {
      await request(api + "/products/" + id + "/no-store", shop.auth, undefined, 404);
    } catch {
      check(false, shop.origin + " isolamento no catálogo legado");
    }
    for (const headers of [shop.headers, shop.auth]) {
      try {
        await request(api + "/products/" + id, headers, undefined, 404);
      } catch {
        check(false, shop.origin + " isolamento do produto de outra loja");
      }
    }
  }
}
if (!process.exitCode)
  console.log(
    "OK HTTPS, login, planos, frete, configurações, catálogos e isolamento das lojas.",
  );

// Optional checks against an existing paid sandbox purchase. Never place an order.
if (process.env.MOSTRA_SALE_ID && results.every(Boolean)) {
  const id = Number(process.env.MOSTRA_SALE_ID);
  const before = Number(process.env.MOSTRA_STOCK_BEFORE);
  const [free, complete] = results;
  try {
    const sales = api + "/products/sales";
    const query = "/search?term=" + id;
    const [orders, other, overview, plan] = await Promise.all([
      request(sales + query, complete.auth),
      request(sales + query, free.auth),
      request(sales + "/overview", complete.auth),
      request(api + "/store/plan", complete.auth),
    ]);
    const order = orders.content.find((sale) => sale.id === id);
    const paidStates = ["APROVADO", "PREPARANDO", "ENVIADO", "ENTREGUE"];
    check(!other.content.some((sale) => sale.id === id), "pedido isolado");
    const pac = process.env.MOSTRA_EXPECT_PAC === "1";
    check(
      paidStates.includes(order?.status) && order.storeId === complete.info.id,
      "pedido pago da Sete Doces",
    );
    if (pac) {
      check(
        order.paymentMethod === "MERCADO_PAGO" &&
          order.shippingMethod === "melhor_envio:1" &&
          order.shippingFee === 3066 &&
          order.totalPrice === 4266 &&
          order.items.length === 1 &&
          order.items[0].product.id === 3,
        "Mercado Pago, caixa de R$ 12 e PAC de R$ 30,66",
      );
      check(
        Boolean(order.melhorEnvioShipmentId && order.melhorEnvioTrackingCode) &&
          new URL(order.melhorEnvioLabelUrl).origin === "https://sandbox.melhorenvio.com.br",
        "remessa, rastreio e etiqueta de sandbox no mesmo pedido",
      );
    } else {
      check(
        order.totalPrice === 2400 && order.shippingMethod === "pickup",
        "venda aprovada de R$ 24 com retirada",
      );
    }
    check(
      overview.recentSales.some((sale) => sale.id === id && sale.status === order?.status),
      "pedido no resumo do painel",
    );
    const item = order.items[0];
    if (process.env.MOSTRA_EXPECT_REVIEW === "1") {
      const [adminReviews, publicReviews, otherReviews] = await Promise.all([
        request(api + "/reviews/admin", complete.auth),
        request(api + "/reviews/products/" + item.product.id, complete.headers),
        request(api + "/reviews/admin", free.auth),
      ]);
      const matches = adminReviews.filter((row) => row.saleItemId === item.id);
      const review = matches[0];
      check(order.status === "ENTREGUE", "recebimento confirmado pelo convidado");
      check(
        matches.length === 1 && review.reviewerName === "Cliente verificado" &&
          review.productId === item.product.id && review.rating === 4,
        "uma avaliação de teste vinculada ao item e sem nome pessoal",
      );
      check(
        publicReviews.some((row) => row.id === review?.id && row.status === "PUBLISHED"),
        "avaliação publicada no produto",
      );
      check(
        !otherReviews.some((row) => row.id === review?.id),
        "avaliação isolada entre lojas",
      );
      if (!process.exitCode) console.log("OK recebimento e avaliação do convidado.");
    }
    const product = await request(api + "/products/" + item.product.id, complete.auth);
    console.log("Estado atual do pedido de teste", {
      id, status: order.status, amount: order.totalPrice, method: order.shippingMethod,
      overview: overview.recentSales.find(sale => sale.id === id)?.status,
      units: item.quantity, stock: product.quantity,
      variants: product.variations.map(v => [v.id, v.price, v.quantity]),
    });
    check(item.quantity === 1, "uma unidade no pedido");
    if (process.env.MOSTRA_STOCK_BEFORE) {
      check(product.quantity === before - 1, "baixa unitária de estoque");
    } else {
      console.log("Estoque histórico não comparado. Use MOSTRA_STOCK_BEFORE logo após uma compra.");
    }
    check(
      plan.plan === "COMPLETE" && plan.lastPaymentStatus === "processed" &&
        Date.parse(plan.paidThrough) > Date.now(),
      "assinatura com período pago vigente",
    );
    if (!process.exitCode) console.log("OK venda, painel e período pago.");
  } catch {
    check(false, "verificação do pedido de demonstração");
  }
}
