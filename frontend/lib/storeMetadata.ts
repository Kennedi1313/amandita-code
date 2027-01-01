import type { IncomingMessage, ServerResponse } from "node:http";
import axios from "axios";
import {
  getApiBaseUrl,
  normalizeStoreDomain,
  hasProductPromotion,
} from "@/lib/productClient";
import type { StoreInfo } from "@/types/StoreInfo";
import type { ProductsResponse } from "@/types/ProductTypes";
import type { PriceRange } from "@/lib/priceFilter";

export function requestStoreDomain(req: IncomingMessage) {
  const host = req.headers["x-mostra-host"] || req.headers.host;
  if (typeof host !== "string") return "";
  const domain = normalizeStoreDomain(host.split(":")[0]);
  return /^[a-z0-9.-]+$/.test(domain) ? domain : "";
}

// Only public requests belong here. Do not forward cookies or admin credentials.
export async function publicData<T>(domain: string, path: string): Promise<T> {
  const { data } = await axios.get<T>(getApiBaseUrl() + path, {
    headers: { "X-Store-Domain": domain },
    timeout: 12000,
    maxRedirects: 0,
  });
  return data;
}

export async function getStoreMetadata(domain: string) {
  const data = await publicData<StoreInfo>(domain, "/store/info");
  if (data.domain !== domain || !data.name) throw new Error("Loja inválida");
  // Explicitly limit what can be embedded in the storefront HTML.
  const fields = [
    "id",
    "domain",
    "name",
    "plan",
    "logoUrl",
    "headerBackgroundColor",
    "bannerUrl",
    "bannerMobileUrl",
    "iconUrl",
    "categories",
    "instagram",
    "whatsapp",
    "pickupEnabled",
    "pickupAddress",
    "localDeliveryEnabled",
    "localDeliveryFee",
    "localDeliveryEta",
    "shippingOriginZip",
    "deliveryDistanceRanges",
    "freeShippingMinAmount",
    "mercadoPagoConfigured",
    "melhorEnvioConfigured",
    "melhorEnvioOriginZip",
    "createdAt",
    "updatedAt",
  ] as const satisfies readonly (keyof StoreInfo)[];
  const snapshot: Partial<StoreInfo> = {};
  for (const key of fields) {
    if (data[key] !== undefined) Object.assign(snapshot, { [key]: data[key] });
  }
  if (/^[0-9]{14}$/.test(data.taxDocument || ""))
    snapshot.taxDocument = data.taxDocument;
  return snapshot;
}

export function unavailable(res: ServerResponse, error: unknown) {
  if (axios.isAxiosError(error) && error.response?.status === 404) {
    return { notFound: true as const };
  }
  res.statusCode = 503;
  res.setHeader("Retry-After", "60");
  res.setHeader("Cache-Control", "private, no-store");
  return { props: { unavailable: true } };
}

export async function catalogPage(
  req: IncomingMessage,
  res: ServerResponse,
  category?: string,
) {
  const domain = requestStoreDomain(req);
  if (!domain) return { notFound: true as const };
  const promo = category === "promo";
  const path = promo
    ? "/products?page=0&size=500"
    : category
      ? "/products/by-category?page=0&size=8&category=" +
        encodeURIComponent(category)
      : "/products?page=0&size=8";
  try {
    const [storeMetadata, page, priceRange] = await Promise.all([
      getStoreMetadata(domain),
      publicData<ProductsResponse>(domain, path),
      category && !promo
        ? publicData<PriceRange>(
            domain,
            "/products/by-category/price-range?category=" + encodeURIComponent(category),
          ).catch(() => null)
        : Promise.resolve(null),
    ]);
    const matches = promo
      ? page.content.filter(hasProductPromotion)
      : page.content;
    return {
      props: {
        storeMetadata,
        category: category || "",
        products: promo ? matches.slice(0, 50) : matches,
        itemsCount: promo ? matches.length : page.totalElements,
        priceRange,
      },
    };
  } catch (error) {
    return unavailable(res, error);
  }
}
