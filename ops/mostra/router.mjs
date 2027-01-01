const base = "mostradigital.com.br";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const host = url.hostname;
    if (host !== base && !/^[a-z0-9-]+\.mostradigital\.com\.br$/.test(host)) {
      return new Response(null, { status: 404 });
    }
    if (["boram", "painel"].includes(host.split(".")[0])) return fetch(request);
    if (url.protocol !== "https:" || host === "www." + base) {
      url.protocol = "https:";
      if (host === "www." + base) url.hostname = base;
      return Response.redirect(url.toString(), 308);
    }

    let service = "frontend";
    if (host === base) service = "portal";
    else if (host === "admin." + base) service = "admin";
    else if (host === "api." + base) service = "api";
    if (service === "api" && !url.pathname.startsWith("/api/v1/")) {
      return new Response(null, { status: 404 });
    }
    if (service === "admin" && !url.pathname.split("/").pop().includes(".")) {
      url.pathname = "/";
    }
    if (service === "portal" && /^\/login\/?$/.test(url.pathname)) {
      url.pathname = "/";
    }
    url.hostname = "mostradigital-" + service + ".onrender.com";
    const upstream = new Request(url.toString(), request);
    upstream.headers.set("X-Mostra-Host", host);
    upstream.headers.set("X-Forwarded-Host", host);
    const result = await fetch(upstream, {
      redirect: "manual",
      cache: "no-store",
    });
    const response = new Response(result.body, result);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("X-Content-Type-Options", "nosniff");
    if (service === "api" || service === "frontend") {
      response.headers.set("Cache-Control", "private, no-store");
    }
    const location = result.headers.get("Location");
    if (location) {
      const redirect = new URL(location, url);
      if (redirect.hostname === url.hostname) {
        redirect.hostname = host;
        response.headers.set("Location", redirect.toString());
      }
    }
    return response;
  },
};
