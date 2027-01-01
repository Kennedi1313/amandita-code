// Public stage smoke test. One GET per route, no cookies or redirects.
// Measures time through body download, excluding JS execution and subresources.
const base = "mostradigital.com.br";
const portal = "https://" + base;
const admin = "https://admin." + base;
const samples = [];

async function probe(origin, path, expected = 200) {
  const started = performance.now();
  const issues = [];
  const warnings = [];
  const sample = { origin, path, issues, warnings };
  samples.push(sample);
  try {
    const response = await fetch(origin + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(150000),
    });
    sample.status = response.status;
    const body = await response.text();
    sample.ms = Math.round(performance.now() - started);
    if (response.status !== expected) {
      issues.push("esperado " + expected);
      return;
    }
    if (expected === 308) {
      if (response.headers.get("location") !== portal + "/")
        issues.push("redirecionamento incorreto");
      return;
    }
    if (!/noindex/i.test(response.headers.get("x-robots-tag")))
      issues.push("stage sem noindex");
    const type = response.headers.get("content-type") || "";
    if (path === "/robots.txt") {
      if (
        !type.includes("text/plain") ||
        !body.includes("Sitemap: " + origin + "/sitemap.xml")
      )
        issues.push("robots incorreto");
      return;
    }
    if (path === "/sitemap.xml") {
      const links = Array.from(
        body.matchAll(/<loc>(.*?)<\/loc>/g),
        (m) => m[1],
      );
      if (
        !type.includes("xml") ||
        !links.includes(origin + "/") ||
        links.some((link) => !link.startsWith(origin + "/"))
      )
        issues.push("sitemap inválido ou de outra loja");
      const detail = links.find((link) =>
        link.startsWith(origin + "/details/"),
      );
      if (!detail || !/^\/details\/\d+$/.test(detail.slice(origin.length))) {
        issues.push("produto ausente no sitemap");
        return;
      }
      return detail.slice(origin.length);
    }
    if (!type.includes("text/html") || !/<html\b/i.test(body))
      issues.push("HTML ausente");
    if (!/<html\b[^>]*lang=["']pt(?:-BR)?["']/i.test(body))
      warnings.push("sem idioma pt");
    if (!/<meta\b[^>]*name=["']viewport["'][^>]*width=device-width/i.test(body))
      warnings.push("viewport");
    if (
      /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:\.0)?(?:,|["'])/i.test(
        body,
      )
    )
      warnings.push("zoom restrito");
    if (!/<title\b[^>]*>[^<]+<\/title>/i.test(body))
      warnings.push("sem título");
    if (
      (body.match(/<img\b[^>]*>/gi) || []).some((tag) => !/\salt=/i.test(tag))
    )
      warnings.push("imagem sem alt");
    if (path === "/" || path.startsWith("/details/")) {
      if (!/<meta\b[^>]*name=["']description["']/i.test(body))
        warnings.push("sem descrição");
      if (!/<h1\b/i.test(body)) warnings.push("sem H1");
      const canonical = body.match(
        /<link\b[^>]*rel=["']canonical["'][^>]*>/i,
      )?.[0];
      if (!canonical) warnings.push("sem canonical");
      else if (!canonical.includes(origin + path))
        warnings.push("rever canonical");
    }
  } catch {
    issues.push("falha HTTPS ou timeout");
  }
}

await probe(portal, "/");
await probe(portal, "/login");
await probe("https://www." + base, "/", 308);
await probe(admin, "/");
await probe(admin, "/dashboard");
for (const slug of ["amandita", "setedoces"]) {
  const origin = "https://" + slug + "." + base;
  for (const path of [
    "/",
    "/cart",
    "/checkout",
    "/login",
    "/signup",
    "/favorites",
    "/policies/shipping",
    "/policies/returns",
    "/policies/privacy",
    "/policies/terms",
    "/robots.txt",
  ]) {
    await probe(origin, path);
  }
  const detail = await probe(origin, "/sitemap.xml");
  if (detail) await probe(origin, detail);
  await probe(origin, "/pagina-inexistente-mostra", 404);
}
for (const sample of samples) {
  console.log(
    sample.origin + sample.path,
    sample.status || "-",
    sample.ms == null ? "-" : sample.ms + "ms",
    ...sample.issues,
    ...sample.warnings,
  );
}
const failures = samples.filter((s) => s.issues.length);
const timings = samples
  .map((s) => s.ms)
  .filter(Number.isFinite)
  .sort((a, b) => a - b);
const percentile = (p) => timings[Math.ceil(timings.length * p) - 1];
console.log({
  total: samples.length,
  falhas: failures.length,
  avisosHTML: samples.filter((s) => s.warnings.length).length,
  p50ms: percentile(0.5),
  p95ms: percentile(0.95),
  maxms: timings.at(-1),
});
if (failures.length) process.exitCode = 1;
