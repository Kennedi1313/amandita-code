import type { IncomingMessage } from "node:http";
import axios from "axios";
import { getApiBaseUrl, normalizeStoreDomain } from "@/lib/productClient";

export function requestStoreDomain(req: IncomingMessage) {
  const host = req.headers["x-mostra-host"] || req.headers.host;
  if (typeof host !== "string") return "";
  const domain = normalizeStoreDomain(host.split(":")[0]);
  return /^[a-z0-9.-]+$/.test(domain) ? domain : "";
}

export async function getStoreMetadata(domain: string) {
  if (!domain) return null;
  try {
    const { data } = await axios.get(getApiBaseUrl() + "/store/info", {
      headers: { "X-Store-Domain": domain },
      timeout: 5000,
    });
    if (data.domain !== domain || !data.name) return null;
    return { domain, name: String(data.name) };
  } catch {
    // Keep the normal client retry when a sleeping API misses the SSR deadline.
    return null;
  }
}
