import axios from "axios";
import { getStoreConfig, getStoreDomain, getStoreHeaders, getUrl } from "./client";

const getAuthConfig = () => ({
  headers: {
    ...getStoreHeaders(),
    Authorization: `Bearer ${localStorage.getItem("access_token")}`,
  },
});

export const getProducts = async (currentPage) => {
  try {
    return await axios.get(
      `${getUrl()}/api/v1/products?page=${currentPage}&size=${8}`,
      getStoreConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const getSales = async (page, term, status, signal) => {
  const { data } = await axios.get(`${getUrl()}/api/v1/products/sales/search`, {
    ...getStoreConfig(),
    params: { page, term, status },
    signal,
  });
  return data;
};

export const getCustomerSales = async (customerId, page, signal) => {
  const { data } = await axios.get(
    `${getUrl()}/api/v1/products/sales/customer/${customerId}`,
    { ...getStoreConfig(), params: { page }, signal },
  );
  return data;
};

export const getGuestBuyers = async (page, signal) => {
  const { data } = await axios.get(
    `${getUrl()}/api/v1/products/sales/guests`,
    { ...getStoreConfig(), params: { page }, signal },
  );
  return data;
};

export const getGuestSales = async (email, page, signal) => {
  const { data } = await axios.get(
    `${getUrl()}/api/v1/products/sales/guests/orders`,
    { ...getStoreConfig(), params: { email, page }, signal },
  );
  return data;
};

export const getSale = async (saleId, signal) => {
  const { data } = await axios.get(
    `${getUrl()}/api/v1/products/sales/detail/${saleId}`,
    { ...getStoreConfig(), signal },
  );
  return data;
};

export const getSalesOverview = async (days, signal) => {
  const { data } = await axios.get(`${getUrl()}/api/v1/products/sales/overview`, {
    ...getStoreConfig(),
    params: { days, zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    signal,
  });
  return data;
};

export const reconcileMercadoPagoSales = async () => {
  return await axios.post(
    `${getUrl()}/api/v1/payment/mercadopago/reconcile-pending`,
    {},
    getAuthConfig(),
  );
};

export const updateSale = async (details) => {
  try {
    return await axios.post(`${getUrl()}/api/v1/products/sales`, details, {
      ...getAuthConfig(),
    });
  } catch (e) {
    throw e;
  }
};

export const createMelhorEnvioLabel = async (saleId, invoiceKey) => {
  return await axios.post(
    `${getUrl()}/api/v1/melhorenvio/sales/${saleId}/label`,
    invoiceKey ? { invoiceKey } : {},
    getAuthConfig(),
  );
};

export const printMelhorEnvioLabel = async (saleId) => {
  return await axios.post(
    `${getUrl()}/api/v1/melhorenvio/sales/${saleId}/print`,
    {},
    getAuthConfig(),
  );
};

export const refreshMelhorEnvioTracking = async (saleId) => {
  return await axios.post(
    `${getUrl()}/api/v1/melhorenvio/sales/${saleId}/tracking`,
    {},
    getAuthConfig(),
  );
};

export const getProductsByCategory = async (category, currentPage) => {
  try {
    return await axios.get(
      `${getUrl()}/api/v1/products/by-category?category=${category}&page=${currentPage}&size=${8}`,
      getStoreConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const getProductsByName = async (query, currentPage) => {
  try {
    return await axios.get(`${getUrl()}/api/v1/products/by-name`, {
      headers: getStoreConfig().headers,
      params: {
        query,
        page: currentPage,
        size: 8,
      },
    });
  } catch (e) {
    throw e;
  }
};

export const fetchCustomerByCPF = async (cpf) => {
  try {
    return await axios.get(
      `${getUrl()}/api/v1/customers/cpf/${cpf}`,
      getStoreConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const sell = async (details) => {
  try {
    return await axios.post(`${getUrl()}/api/v1/products/sell`, details, {
      ...getAuthConfig(),
    });
  } catch (e) {
    throw e;
  }
};

export const saveProduct = async (product, image) => {
  try {
    let productId = await axios.post(`${getUrl()}/api/v1/products`, product, {
      ...getAuthConfig(),
    });
    if (image) {
      const formData = new FormData();
      formData.append("file", image);
      await axios.post(
        `${getUrl()}/api/v1/products/${productId.data}/profile-image`,
        formData,
        {
          ...getAuthConfig(),
          "Content-Type": "multipart/form-data",
        },
      );
    }
  } catch (e) {
    throw e;
  }
};

export const getSavedProduct = async (id) => {
  const { data } = await axios.get(`${getUrl()}/api/v1/products/${id}`, getStoreConfig());
  return data;
};

export const saveProductMultiImage = async (formData) => {
  try {
    const response = await axios.post(
      `${getUrl()}/api/v1/products/with-images`,
      formData,
      {
        ...getAuthConfig(),
        headers: {
          ...getAuthConfig().headers,
          "Content-Type": "multipart/form-data",
        },
      },
    );

    return response.data; // Pode ser o productId ou os dados do produto criado
  } catch (e) {
    throw e;
  }
};

export const updateProduct = async (id, update) => {
  try {
    return await axios.put(`${getUrl()}/api/v1/products/${id}`, update, {
      ...getAuthConfig(),
      "Content-Type": "multipart/form-data",
    });
  } catch (e) {
    throw e;
  }
};

export const deleteProduct = async (id) => {
  try {
    return await axios.delete(`${getUrl()}/api/v1/products/${id}`, {
      ...getAuthConfig(),
    });
  } catch (e) {
    throw e;
  }
};

export const setProductPublished = async (id, published) => {
  try {
    return await axios.put(
      `${getUrl()}/api/v1/products/${id}/publication`,
      { published },
      getAuthConfig(),
    );
  } catch (e) {
    throw e;
  }
};

export const uploadProductPicture = async (id, formData) => {
  try {
    return axios.post(
      `${getUrl()}/api/v1/products/${id}/profile-image`,
      formData,
      {
        ...getAuthConfig(),
        "Content-Type": "multipart/form-data",
      },
    );
  } catch (e) {
    throw e;
  }
};

export const getProductImagesById = async (id) => {
  try {
    const response = await axios.get(
      `${getUrl()}/api/v1/products/${id}/images`,
      getStoreConfig(),
    );
    return {
      ...response,
      data: response.data.map((image) => ({
        ...image,
        url: productsPictureUrl(id, image.id),
      })),
    };
  } catch (e) {
    throw e;
  }
};

export const productsPictureUrl = (id, imageId) => {
  const params = new URLSearchParams();
  const storeDomain = getStoreDomain();
  if (imageId) {
    params.set("imageId", imageId);
  }
  if (storeDomain) {
    params.set("storeDomain", storeDomain);
  }

  const query = params.toString();
  return `${getUrl()}/api/v1/products/${id}/profile-image${query ? `?${query}` : ""}`;
};

export const cancelOrder = (id, restock) =>
  axios.post(
    `${getUrl()}/api/v1/products/sales/${id}/cancel`,
    { restock },
    getAuthConfig(),
  );

export const dismissCancellationRequest = (id) =>
  axios.post(
    `${getUrl()}/api/v1/products/sales/${id}/dismiss-request`,
    {},
    getAuthConfig(),
  );
