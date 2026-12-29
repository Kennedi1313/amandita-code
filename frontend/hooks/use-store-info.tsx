import { createContext, useContext, useState, useEffect } from "react";
import { StoreInfo } from "../types/StoreInfo";
import { getStoreInfo } from "@/lib/client";
import { getCurrentStoreDomain } from "@/lib/productClient";

const normalizeAssetPath = (value: string) => {
  if (!value) return value;
  if (value.match(/^https?:\/\//i)) return value;
  const trimmed = value.startsWith("/") ? value.substring(1) : value;
  return trimmed.replace(/\.png$/i, "");
};

const normalizeOptionalBrandAsset = (value: string) =>
  value === "logos/local" ||
  value === "banners/local" ||
  value === "banners/local_mobile"
    ? ""
    : normalizeAssetPath(value);

const normalizeStoreInfo = (storeInfo: StoreInfo): StoreInfo => ({
  ...storeInfo,
  logoUrl: normalizeOptionalBrandAsset(storeInfo.logoUrl),
  bannerUrl: normalizeOptionalBrandAsset(storeInfo.bannerUrl),
  bannerMobileUrl: storeInfo.bannerMobileUrl
    ? normalizeOptionalBrandAsset(storeInfo.bannerMobileUrl)
    : "",
  iconUrl: normalizeOptionalBrandAsset(storeInfo.iconUrl),
  categories: storeInfo.categories ?? [],
  checkoutEnabled:
    storeInfo.plan === "COMPLETE" &&
    ((storeInfo.pickupEnabled !== false &&
      Boolean(
        storeInfo.pickupAddress?.zip?.trim() &&
        storeInfo.pickupAddress?.street?.trim() &&
        storeInfo.pickupAddress?.number?.trim() &&
        storeInfo.pickupAddress?.district?.trim() &&
        storeInfo.pickupAddress?.city?.trim() &&
        storeInfo.pickupAddress?.state?.trim(),
      )) ||
      (storeInfo.localDeliveryEnabled !== false &&
        Boolean(
          storeInfo.shippingOriginZip?.replace(/\D/g, "").length === 8 &&
          (storeInfo.deliveryDistanceRanges?.length || 0) > 0,
        ))),
});

type StoreState = {
  store: StoreInfo | null;
  status: "loading" | "ready" | "missing" | "offline";
};

let pending: Promise<StoreInfo> | undefined;

function loadStore() {
  if (!pending) {
    const domain = getCurrentStoreDomain();
    pending = getStoreInfo()
      .then(({ data }) => {
        if (data.domain !== domain)
          throw new Error("Domínio da loja não confere.");
        return normalizeStoreInfo(data);
      })
      .finally(() => {
        pending = undefined;
      });
  }
  return pending;
}

export function useStoreState(initial?: StoreInfo): StoreState {
  const [state, setState] = useState<StoreState>(() =>
    initial
      ? { store: normalizeStoreInfo(initial), status: "ready" }
      : { store: null, status: "loading" },
  );

  useEffect(() => {
    if (initial) {
      setState({ store: normalizeStoreInfo(initial), status: "ready" });
      return;
    }
    let active = true;
    loadStore().then(
      (store) => {
        if (active) setState({ store, status: "ready" });
      },
      (error) => {
        if (!active) return;
        setState({
          store: null,
          status: error.response?.status === 404 ? "missing" : "offline",
        });
      },
    );
    return () => {
      active = false;
    };
  }, [initial]);

  return state;
}

export const StoreContext = createContext<StoreInfo | null>(null);

export default function useStoreInfo(): StoreInfo | null {
  return useContext(StoreContext);
}
