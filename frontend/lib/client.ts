import axios from "axios";
import { getApiBaseUrl, getStoreRequestConfig, normalizeStoreDomain } from "./productClient";

const getStoredAccessToken = () => {
  if (typeof window === "undefined") {
    return "";
  }
  return (localStorage.getItem("access_token") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
};

if (typeof window !== "undefined") {
  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error.response?.status;
      if (status === 401) {
        localStorage.removeItem("access_token");
        const currentPath = `${window.location.pathname}${window.location.search}`;
        if (!window.location.pathname.startsWith("/login")) {
          window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
        }
      }
      return Promise.reject(error);
    },
  );
}

const getAuthConfig = () => ({
  headers: {
    ...getStoreRequestConfig().headers,
    ...(getStoredAccessToken()
      ? { Authorization: `Bearer ${getStoredAccessToken()}` }
      : {}),
  },
});

export const login = async (usernameAndPassword: any) => {
  try {
    return await axios.post(
      `${getUrl()}/auth/login`,
      usernameAndPassword,
      getStoreRequestConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const loginWithGoogle = async (credential: string) => {
  try {
    return await axios.post(
      `${getUrl()}/auth/google`,
      { credential },
      getStoreRequestConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const getCustomers = async () => {
  try {
    return await axios.get(`${getUrl()}/customers`, getStoreRequestConfig());
  } catch (e) {
    throw e;
  }
};

export const getCustomerPhoto = (id: number, signal: AbortSignal) =>
  axios.get<Blob>(`${getUrl()}/customers/${id}/profile-image`, {
    ...getAuthConfig(),
    responseType: "blob",
    signal,
  });

export const getCustomerByEmail = async (email: string) => {
  try {
    return await axios.get(
      `${getUrl()}/customers/email/${encodeURIComponent(email)}`,
      getAuthConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const getStatusByPaymentId = async (paymentId: any) => {
  try {
    return await axios.get(
      `${getUrl()}/payment/status/${paymentId}`,
      getStoreRequestConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const saveCustomer = async (customer: any) => {
  try {
    return await axios.post(
      `${getUrl()}/customers`,
      customer,
      getStoreRequestConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const findAddressByCep = async (cep: string) => {
  try {
    return axios.get(`https://viacep.com.br/ws/${cep}/json/`);
  } catch (e) {
    throw e;
  }
};

export const createPreference = async (formData: any) => {
  try {
    return await axios.post(`${getUrl()}/payment/preference`, formData);
  } catch (e) {
    throw e;
  }
};

export const createPayment = async (paymentData: any) => {
  try {
    const amount = parseFloat((paymentData.transaction_amount || 0).toFixed(2));
    paymentData.transaction_amount = amount;
    if (paymentData.payment_method_id == "pix") {
      return await axios.post(`${getUrl()}/payment/pix`, paymentData, {
        headers: {
          ...getStoreRequestConfig().headers,
          "Content-Type": "application/json",
        },
      });
    } else {
      return await axios.post(`${getUrl()}/payment/credit-card`, paymentData, {
        headers: {
          ...getStoreRequestConfig().headers,
          "Content-Type": "application/json",
        },
      });
    }
  } catch (e) {
    throw e;
  }
};

export const createAsaasCheckout = async (checkoutData: any) => {
  try {
    return await axios.post(`${getUrl()}/payment/asaas/checkout`, checkoutData, {
      headers: {
        ...getAuthConfig().headers,
        "Content-Type": "application/json",
      },
    });
  } catch (e) {
    throw e;
  }
};

export const createMercadoPagoCheckout = async (checkoutData: any) => {
  return axios.post(`${getUrl()}/payment/mercadopago/checkout`, checkoutData, {
    headers: {
      ...getAuthConfig().headers,
      "Content-Type": "application/json",
    },
  });
};

export const getMercadoPagoSaleStatus = async (saleId: string | number) =>
  axios.get(`${getUrl()}/payment/mercadopago/sale/${saleId}`, getAuthConfig());

export const getGuestMercadoPagoSaleStatus = async (
  saleId: string | number,
  token: string,
) =>
  axios.get(
    `${getUrl()}/payment/mercadopago/guest-sale/${saleId}`,
    { ...getStoreRequestConfig(), params: { token } },
  );

export const getSales = async () => {
  try {
    return await axios.get(`${getUrl()}/products/sales`, getStoreRequestConfig());
  } catch (e) {
    throw e;
  }
};

export const getSaleById = async (saleId: string) => {
  try {
    return await axios.get(
      `${getUrl()}/products/sales/${saleId}`,
      getStoreRequestConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const getSalesByCustomerEmail = async (email: string, beforeId?: number) => {
  try {
    return await axios.get(
      `${getUrl()}/products/sales/email/${encodeURIComponent(email)}`,
      { ...getAuthConfig(), params: { beforeId } },
    );
  } catch (e) {
    throw e;
  }
};

export const updateSale = async (details: any) => {
  try {
    return await axios.post(`${getUrl()}/products/sales`, details, {
      ...getAuthConfig(),
    });
  } catch (e) {
    throw e;
  }
};

export const updateCustomer = async (
  customerId: number,
  updateRequest: any,
) => {
  try {
    return await axios.put(
      `${getUrl()}/customers/${customerId}`,
      updateRequest,
      { ...getAuthConfig() },
    );
  } catch (e) {
    throw e;
  }
};

export const getStoreInfo = async () => {
  // Render may suspend a free instance between visits. Retry only this read.
  const stage = process.env.NEXT_PUBLIC_STAGE === "true";
  const request = () =>
    axios.get(`${getUrl()}/store/info`, {
      ...getStoreRequestConfig(),
      timeout: stage ? 75000 : 15000,
    });
  try {
    return await request();
  } catch (error) {
    if (!stage || !axios.isAxiosError(error)) throw error;
    const retryable =
      error.code === "ECONNABORTED" ||
      [502, 503, 504, 524].includes(error.response?.status ?? 0);
    if (!retryable) throw error;
    return request();
  }
};

export const getLocalDeliveryQuote = async (zip: string, subtotal: number) => {
  return axios.get(`${getUrl()}/store/shipping/quote`, {
    ...getStoreRequestConfig(),
    params: { zip, subtotal },
  });
};

export const getMelhorEnvioQuote = async (payload: Record<string, unknown>) => {
  return axios.post(`${getUrl()}/melhorenvio/quote`, payload, getStoreRequestConfig());
};

export const getProductReviews = async (productId: number) =>
  axios.get(`${getApiBaseUrl()}/reviews/products/${productId}`, getStoreRequestConfig());

export const getMyReviewedSaleItems = async () =>
  axios.get(`${getApiBaseUrl()}/reviews/mine`, getAuthConfig());

export const createProductReview = async (payload: { saleItemId: number; rating: number; title?: string; comment?: string }) =>
  axios.post(`${getApiBaseUrl()}/reviews`, payload, getAuthConfig());

export const getStoreInfoByDomain = async (domain: string) => {
  try {
    return await axios.get(`${getUrl()}/store/info`, {
      headers: {
        "X-Store-Domain": normalizeStoreDomain(domain),
      },
    });
  } catch (e) {
    throw e;
  }
};

export const getUrl = () => {
  return getApiBaseUrl();
}

export const confirmReceipt = (saleId: string | number, guestToken?: string) => {
  const base = getUrl() + "/payment/mercadopago/";
  return guestToken
    ? axios.post(base + "guest-sale/" + saleId + "/receipt", { token: guestToken }, getStoreRequestConfig())
    : axios.post(base + "sale/" + saleId + "/receipt", {}, getAuthConfig());
};

export const requestOrderCancellation = (saleId: string | number, guestToken?: string) =>
  guestToken
    ? axios.post(getUrl() + "/order-requests/guest/" + saleId, { token: guestToken }, getStoreRequestConfig())
    : axios.post(getUrl() + "/order-requests/customer/" + saleId, {}, getAuthConfig());

export const createGuestReview = (
  saleId: string,
  payload: {
    token: string;
    saleItemId: number;
    rating: number;
    comment: string;
  },
) =>
  axios.post(
    `${getUrl()}/payment/mercadopago/guest-sale/${saleId}/reviews`,
    payload,
    getStoreRequestConfig(),
  );
