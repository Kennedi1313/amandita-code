import ShippingOrigin from "./components/ShippingOrigin.jsx";
import {
  PHOTO_TYPES,
  photoErrorMessage,
  preparePhoto,
} from "./services/photos.js";
import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  HStack,
  Heading,
  Icon,
  IconButton,
  Image,
  Input,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  SimpleGrid,
  Spinner,
  Stack,
  Switch,
  Text,
} from "@chakra-ui/react";
import SidebarWithHeader from "./components/shared/SideBar.jsx";
import PageHeader from "./components/shared/PageHeader.jsx";
import {
  getStorefrontUrl,
  getStoreInfo,
  updateStoreInfo,
  uploadStoreImage,
  getMercadoPagoConnectUrl,
  getMelhorEnvioAuthorizeUrl,
  findAddressByCep,
} from "./services/client.js";
import {
  errorNotification,
  successNotification,
} from "./services/notification.js";
import {
  FiCopy,
  FiCheckCircle,
  FiExternalLink,
  FiGlobe,
  FiImage,
  FiAlertCircle,
  FiSave,
  FiUpload,
  FiPlus,
  FiTrash2,
  FiTruck,
  FiMapPin,
  FiPackage,
  FiShoppingBag,
  FiMoreHorizontal,
} from "react-icons/fi";
import { SiMercadopago } from "react-icons/si";

const centsToDecimal = (value) => (Number(value || 0) / 100).toFixed(2);
const decimalToCents = (value) => {
  const parsed = Number(String(value || "0").replace(",", "."));
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
};
const maskCep = (value) => {
  const digits = String(value || "")
    .replace(/\D/g, "")
    .slice(0, 8);
  return digits.length > 5
    ? `${digits.slice(0, 5)}-${digits.slice(5)}`
    : digits;
};
const getContrastingColor = (hexColor) => {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hexColor || "")) return "#1F1D1B";
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(hexColor.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance =
    0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.179 ? "#000000" : "#FFFFFF";
};
const emptyPickupAddress = () => ({
  zip: "",
  street: "",
  number: "",
  district: "",
  city: "",
  state: "",
  reference: "",
});
const normalizePickupAddress = (address) => ({
  ...emptyPickupAddress(),
  ...(address || {}),
  zip: address?.zip || "",
  street: address?.street || "",
  number: address?.number || "",
  district: address?.district || "",
  city: address?.city || "",
  state: address?.state || "",
  reference: address?.reference || "",
});

const MoneyInput = ({ value, onChange, ...inputProps }) => {
  const [draft, setDraft] = useState(centsToDecimal(value));
  const emittedValue = useRef(value);

  useEffect(() => {
    if (value !== emittedValue.current) {
      emittedValue.current = value;
      setDraft(centsToDecimal(value));
    }
  }, [value]);

  const commitDraft = () => {
    const cents = decimalToCents(draft);
    setDraft(centsToDecimal(cents));
    if (cents !== value) onChange(cents);
  };

  return (
    <Input
      {...inputProps}
      type="text"
      inputMode="decimal"
      value={draft}
      onChange={(event) => {
        const next = event.target.value.replace(/[^\d,.]/g, "");
        const cents = decimalToCents(next);
        setDraft(next);
        emittedValue.current = cents;
        onChange(cents);
      }}
      onFocus={(event) => event.target.select()}
      onBlur={commitDraft}
    />
  );
};

const StoreSettings = ({ section = "store" }) => {
  const [store, setStore] = useState({
    name: "",
    taxDocument: "",
    domain: "",
    logoUrl: "",
    headerBackgroundColor: "#FFFFFF",
    bannerUrl: "",
    bannerMobileUrl: "",
    iconUrl: "",
    instagram: "",
    whatsapp: "",
    pickupEnabled: false,
    pickupAddress: emptyPickupAddress(),
    melhorEnvioOriginAddress: emptyPickupAddress(),
    melhorEnvioEnabled: false,
    mercadoPagoEnabled: false,
    localDeliveryEnabled: false,
    localDeliveryFee: 0,
    deliveryDistanceRanges: [],
    freeShippingMinAmount: 0,
    shippingOriginZip: "",
    localDeliveryEta: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState("");
  const [plan, setPlan] = useState("FREE");
  const [mercadoPagoConfigured, setMercadoPagoConfigured] = useState(false);
  const [savedStore, setSavedStore] = useState(null);
  const [mercadoPagoConnecting, setMercadoPagoConnecting] = useState(false);
  const [melhorEnvioConfigured, setMelhorEnvioConfigured] = useState(false);
  const [shippingTab, setShippingTab] = useState("pickup");
  const [melhorEnvioConnecting, setMelhorEnvioConnecting] = useState(false);
  const [pickupCepLoading, setPickupCepLoading] = useState(false);
  const [originCepLoading, setOriginCepLoading] = useState(false);
  const [originAddressPreview, setOriginAddressPreview] = useState("");

  useEffect(() => {
    const connectionResult = new URLSearchParams(window.location.search).get(
      "mercadopago",
    );
    if (connectionResult === "connected") {
      successNotification(
        "Mercado Pago conectado",
        "A loja já pode receber pagamentos pelo Checkout Pro.",
      );
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (connectionResult === "error") {
      errorNotification(
        "Conexão não concluída",
        "Não foi possível conectar a conta Mercado Pago. Tente novamente.",
      );
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    const melhorEnvioResult = new URLSearchParams(window.location.search).get(
      "melhorenvio",
    );
    if (melhorEnvioResult === "connected") {
      successNotification(
        "Melhor Envio conectado",
        "Confira o endereço de postagem e as medidas dos produtos antes de vender.",
      );
      setShippingTab("melhor");
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (melhorEnvioResult === "error") {
      errorNotification(
        "Conexão não concluída",
        "Não foi possível conectar o Melhor Envio. Tente novamente.",
      );
      setShippingTab("melhor");
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    getStoreInfo()
      .then((res) => {
        setPlan(res.data.plan || "FREE");
        const nextStore = {
          name: res.data.name || "",
          taxDocument: res.data.taxDocument || "",
          domain: res.data.domain || "",
          logoUrl: res.data.logoUrl || "",
          headerBackgroundColor: res.data.headerBackgroundColor || "#FFFFFF",
          bannerUrl: res.data.bannerUrl || "",
          bannerMobileUrl: res.data.bannerMobileUrl || "",
          iconUrl: res.data.iconUrl || "",
          instagram: res.data.instagram || "",
          whatsapp: res.data.whatsapp || "",
          pickupEnabled: res.data.pickupEnabled === true,
          pickupAddress: normalizePickupAddress(res.data.pickupAddress),
          melhorEnvioOriginAddress: normalizePickupAddress(
            res.data.melhorEnvioOriginAddress,
          ),
          melhorEnvioEnabled: res.data.melhorEnvioEnabled === true,
          mercadoPagoEnabled: res.data.mercadoPagoEnabled === true,
          localDeliveryEnabled: res.data.localDeliveryEnabled === true,
          localDeliveryFee: res.data.localDeliveryFee || 0,
          deliveryDistanceRanges: (res.data.deliveryDistanceRanges || []).map(
            (range) => ({ ...range }),
          ),
          freeShippingMinAmount: res.data.freeShippingMinAmount || 0,
          shippingOriginZip: res.data.shippingOriginZip || "",
          localDeliveryEta: res.data.localDeliveryEta || "",
        };
        setStore(nextStore);
        setSavedStore(nextStore);
        setMercadoPagoConfigured(res.data.mercadoPagoConfigured === true);
        setMelhorEnvioConfigured(res.data.melhorEnvioConfigured === true);
      })
      .catch((err) => {
        errorNotification(
          err.code || "Erro",
          err.response?.data?.message || "Falha ao carregar dados da loja",
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const handleMercadoPagoConnect = async () => {
    setMercadoPagoConnecting(true);
    try {
      const response = await getMercadoPagoConnectUrl();
      if (!response.data?.authorizationUrl)
        throw new Error("URL de autorização ausente");
      window.location.assign(response.data.authorizationUrl);
    } catch (err) {
      const message =
        typeof err.response?.data === "string"
          ? err.response.data
          : err.response?.data?.message ||
            "Não foi possível iniciar a conexão Mercado Pago.";
      errorNotification("Falha ao conectar", message);
      setMercadoPagoConnecting(false);
    }
  };

  const handleMelhorEnvioConnect = async () => {
    setMelhorEnvioConnecting(true);
    try {
      const response = await getMelhorEnvioAuthorizeUrl();
      window.location.assign(response.data);
    } catch (err) {
      const responseData = err.response?.data;
      const responseMessage =
        typeof responseData === "string" ? responseData : responseData?.message;
      errorNotification(
        "Falha ao conectar",
        responseMessage ||
          "Não foi possível iniciar a conexão do Melhor Envio.",
      );
      setMelhorEnvioConnecting(false);
    }
  };

  const updateField = (field, value) => {
    setStore((current) => ({ ...current, [field]: value }));
  };

  const lookupPickupAddress = async (value) => {
    const zip = String(value || "").replace(/\D/g, "");
    if (zip.length !== 8) return;
    setPickupCepLoading(true);
    try {
      const response = await findAddressByCep(zip);
      if (response.data?.erro) throw new Error("CEP não encontrado.");
      setStore((current) => {
        if (current.pickupAddress.zip.replace(/\D/g, "") !== zip)
          return current;
        return {
          ...current,
          pickupAddress: {
            ...current.pickupAddress,
            street: response.data.logradouro || current.pickupAddress.street,
            district: response.data.bairro || current.pickupAddress.district,
            city: response.data.localidade || current.pickupAddress.city,
            state: response.data.uf || current.pickupAddress.state,
          },
        };
      });
    } catch (error) {
      errorNotification(
        "CEP não encontrado",
        error.message || "Não foi possível consultar este CEP.",
      );
    } finally {
      setPickupCepLoading(false);
    }
  };

  const lookupDeliveryOrigin = async (value) => {
    const zip = String(value || "").replace(/\D/g, "");
    if (zip.length !== 8) return;
    setOriginCepLoading(true);
    try {
      const response = await findAddressByCep(zip);
      if (response.data?.erro) throw new Error("CEP não encontrado.");
      setStore((current) =>
        current.shippingOriginZip.replace(/\D/g, "") === zip
          ? {
              ...current,
              shippingOriginZip: maskCep(current.shippingOriginZip),
            }
          : current,
      );
      setOriginAddressPreview(
        [
          response.data.logradouro,
          response.data.bairro,
          [response.data.localidade, response.data.uf]
            .filter(Boolean)
            .join(" - "),
        ]
          .filter(Boolean)
          .join(", "),
      );
    } catch (error) {
      setOriginAddressPreview("");
      errorNotification(
        "CEP não encontrado",
        error.message || "Não foi possível consultar este CEP.",
      );
    } finally {
      setOriginCepLoading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving || uploadingImage) return;
    setSaving(true);

    try {
      const response = await updateStoreInfo(store);
      setPlan(response.data.plan || plan);
      const nextStore = {
        name: response.data.name || "",
        taxDocument: response.data.taxDocument || "",
        domain: response.data.domain || "",
        logoUrl: response.data.logoUrl || "",
        headerBackgroundColor:
          response.data.headerBackgroundColor || store.headerBackgroundColor,
        bannerUrl: response.data.bannerUrl || "",
        bannerMobileUrl: response.data.bannerMobileUrl || "",
        iconUrl: response.data.iconUrl || "",
        instagram: response.data.instagram || "",
        whatsapp: response.data.whatsapp || "",
        pickupEnabled: response.data.pickupEnabled === true,
        pickupAddress: normalizePickupAddress(
          response.data.pickupAddress || store.pickupAddress,
        ),
        melhorEnvioOriginAddress: normalizePickupAddress(
          response.data.melhorEnvioOriginAddress ||
            store.melhorEnvioOriginAddress,
        ),
        melhorEnvioEnabled: response.data.melhorEnvioEnabled === true,
        mercadoPagoEnabled: response.data.mercadoPagoEnabled === true,
        localDeliveryEnabled: response.data.localDeliveryEnabled === true,
        localDeliveryFee: response.data.localDeliveryFee || 0,
        deliveryDistanceRanges: (
          response.data.deliveryDistanceRanges || []
        ).map((range) => ({ ...range })),
        freeShippingMinAmount: response.data.freeShippingMinAmount || 0,
        shippingOriginZip: response.data.shippingOriginZip || "",
        localDeliveryEta: response.data.localDeliveryEta || "",
      };
      setStore(nextStore);
      setSavedStore(nextStore);
      successNotification("Loja atualizada", "Dados salvos com sucesso.");
    } catch (err) {
      errorNotification(
        err.code || "Erro",
        err.response?.data?.message || "Falha ao salvar dados da loja",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStoreImageUpload = async (type, file) => {
    if (!file || uploadingImage || saving) return;
    const field = {
      logo: "logoUrl",
      icon: "iconUrl",
      banner: "bannerUrl",
      "banner-mobile": "bannerMobileUrl",
    }[type];
    setUploadingImage(type);
    try {
      const photo = await preparePhoto(file, { brand: true });
      const response = await uploadStoreImage(type, photo);
      const url = response.data[field];
      if (!url) throw new Error("Missing image URL");
      setStore((current) => ({ ...current, [field]: url }));
      setSavedStore((current) => current && ({ ...current, [field]: url }));
      successNotification(
        "Imagem atualizada",
        "A vitrine já usa a nova imagem.",
      );
    } catch (err) {
      errorNotification(
        "Não foi possível enviar a imagem",
        photoErrorMessage(err, "Confira a conexão e tente novamente."),
      );
    } finally {
      setUploadingImage("");
    }
  };

  const handleRemoveImage = async (field, label) => {
    if (uploadingImage || saving) return;
    setSaving(true);
    try {
      // Removing an image should not publish the other unsaved fields.
      const { data: saved } = await getStoreInfo();
      const response = await updateStoreInfo({ ...saved, [field]: "" });
      setStore((current) => ({
        ...current,
        [field]: response.data[field] || "",
      }));
      setSavedStore((current) => current && ({ ...current, [field]: response.data[field] || "" }));
      successNotification(
        `${label} removido`,
        `${label} removido com sucesso.`,
      );
    } catch (err) {
      errorNotification(
        "Não foi possível remover a imagem",
        photoErrorMessage(err, "Confira a conexão e tente novamente."),
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SidebarWithHeader>
        <Spinner
          thickness="4px"
          speed="0.65s"
          emptyColor="gray.200"
          color="#1f633c"
          size="xl"
        />
      </SidebarWithHeader>
    );
  }

  const pickupAddressConfigured = Boolean(
    store.pickupAddress.zip.replace(/\D/g, "").length === 8 &&
    store.pickupAddress.street.trim() &&
    store.pickupAddress.number.trim() &&
    store.pickupAddress.district.trim() &&
    store.pickupAddress.city.trim() &&
    /^[A-Za-z]{2}$/.test(store.pickupAddress.state.trim()),
  );
  const localDeliveryConfigured = Boolean(
    plan === "COMPLETE" &&
    store.localDeliveryEnabled &&
    store.shippingOriginZip.replace(/\D/g, "").length === 8 &&
    store.deliveryDistanceRanges.length > 0,
  );
  const shippingConfigured =
    (store.pickupEnabled && pickupAddressConfigured) || localDeliveryConfigured ||
    (plan === "COMPLETE" && melhorEnvioConfigured && store.melhorEnvioEnabled &&
      store.melhorEnvioOriginAddress.zip.replace(/\D/g, "").length === 8 &&
      Boolean(store.melhorEnvioOriginAddress.street && store.melhorEnvioOriginAddress.number &&
        store.melhorEnvioOriginAddress.district && store.melhorEnvioOriginAddress.city &&
        store.melhorEnvioOriginAddress.state));
  const paymentConfigured = mercadoPagoConfigured && store.mercadoPagoEnabled;
  const isCompletePlan = plan === "COMPLETE";
  const onlineCheckoutEnabled =
    isCompletePlan && paymentConfigured && shippingConfigured;
  const hasChanges = savedStore !== null && JSON.stringify(store) !== JSON.stringify(savedStore);
  const pageConfigured =
    section === "payments"
      ? isCompletePlan && paymentConfigured
      : shippingConfigured;
  const pageStatusLabel =
    section === "payments"
      ? !isCompletePlan
        ? "Disponível no plano Completo"
        : paymentConfigured
          ? "Recebimentos configurados"
          : "Recebimentos pendentes"
      : !isCompletePlan
        ? shippingConfigured
          ? "Retirada configurada"
          : "Retirada pendente"
        : shippingConfigured
          ? "Frete configurado"
          : "Frete pendente";

  return (
    <SidebarWithHeader>
      <Box maxW="7xl" mx="auto" px={{ base: 0, md: 6 }} py={{ base: 3, md: 8 }}>
        <Stack spacing={6}>
          <PageHeader
            title={
              section === "payments"
                ? "Recebimentos"
                : section === "shipping"
                  ? "Frete"
                  : "Personalização"
            }
          >
            {section !== "store" && (
              <Box
                px={4}
                py={2}
                borderRadius="full"
                bg={pageConfigured ? "green.50" : "orange.50"}
                color={pageConfigured ? "green.700" : "orange.700"}
                fontWeight="semibold"
                fontSize="sm"
                alignSelf={{ base: "flex-start", md: "center" }}
              >
                <HStack spacing={2}>
                  <Icon as={pageConfigured ? FiCheckCircle : FiAlertCircle} />
                  <Text>{pageStatusLabel}</Text>
                </HStack>
              </Box>
            )}
          </PageHeader>

          {section !== "store" && !onlineCheckoutEnabled && (
            <HStack flexWrap="wrap">
              {!isCompletePlan ? (
                <Text fontSize="sm">Pedidos pelo WhatsApp</Text>
              ) : section === "shipping" && !paymentConfigured ? (
                <Button
                  as="a"
                  href="/dashboard/payments"
                  variant="link"
                  colorScheme="brand"
                >
                  Conectar Mercado Pago
                </Button>
              ) : section === "payments" && !shippingConfigured ? (
                <Button
                  as="a"
                  href="/dashboard/shipping"
                  variant="link"
                  colorScheme="brand"
                >
                  Configurar entrega ou retirada
                </Button>
              ) : null}
            </HStack>
          )}

          {section === "store" && store.domain && (
            <Box
              border="1px solid"
              borderColor="brand.100"
              borderRadius="md"
              bg="brand.50"
              p={4}
            >
              <HStack spacing={3} align="flex-start" flexWrap="wrap">
                <Icon as={FiGlobe} color="#1f633c" mt={1} />
                <Box flex="1" minW={0}>
                  <Text fontWeight="bold">Endereço público da loja</Text>
                  <Text color="gray.600" wordBreak="break-all">
                    {getStorefrontUrl(store.domain)}
                  </Text>
                </Box>
                <HStack flexShrink={0} ml={{ base: "auto", sm: 0 }}>
                  <IconButton
                    aria-label="Copiar endereço da loja"
                    icon={<FiCopy />}
                    variant="ghost"
                    colorScheme="brand"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        getStorefrontUrl(store.domain),
                      );
                      successNotification(
                        "Link copiado",
                        "Endereço da loja copiado.",
                      );
                    }}
                  />
                  <IconButton
                    as="a"
                    href={getStorefrontUrl(store.domain)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Abrir loja"
                    icon={<FiExternalLink />}
                    colorScheme="brand"
                  />
                </HStack>
              </HStack>
            </Box>
          )}

          <Box as="form" onSubmit={handleSubmit}>
            <Stack spacing={5}>
              {section === "store" && (
                <FormControl>
                  <FormLabel>Cor da barra superior da loja</FormLabel>
                  <Box
                    border="1px solid #e2e8f0"
                    borderRadius="md"
                    overflow="hidden"
                    width="100%"
                    padding={3}
                    backgroundColor={"white"}
                  >
                    <HStack
                      align="center"
                      spacing={4}
                      width="100%"
                      overflow="hidden"
                    >
                      <Input
                        aria-label="Escolher cor da barra superior"
                        type="color"
                        value={store.headerBackgroundColor}
                        onChange={(event) =>
                          updateField(
                            "headerBackgroundColor",
                            event.target.value.toUpperCase(),
                          )
                        }
                        width="64px"
                        height="44px"
                        padding="4px"
                        cursor="pointer"
                      />
                      <Input
                        aria-label="Código hexadecimal da cor da barra superior"
                        value={store.headerBackgroundColor}
                        onChange={(event) =>
                          updateField(
                            "headerBackgroundColor",
                            event.target.value,
                          )
                        }
                        onBlur={() => {
                          if (
                            !/^#[0-9A-Fa-f]{6}$/.test(
                              store.headerBackgroundColor,
                            )
                          ) {
                            updateField("headerBackgroundColor", "#FFFFFF");
                          }
                        }}
                        maxLength={7}
                        width="120px"
                        textTransform="uppercase"
                      />
                      <Box
                        border="1px solid"
                        borderColor="gray.200"
                        borderRadius="md"
                        px={4}
                        py={2}
                        width={"100%"}
                        bg={
                          /^#[0-9A-Fa-f]{6}$/.test(store.headerBackgroundColor)
                            ? store.headerBackgroundColor
                            : "#FFFFFF"
                        }
                        color={getContrastingColor(store.headerBackgroundColor)}
                        fontWeight="semibold"
                      >
                        Prévia da barra
                      </Box>
                    </HStack>
                    <HStack
                      mt={2}
                      minH="8"
                      justify="space-between"
                      align="center"
                      spacing={2}
                      padding={3}
                    >
                      <Text fontSize="sm" color="gray.600" mt={2}>
                        A logo não será alterada. Ícones e controles da barra
                        ajustam o contraste automaticamente.
                      </Text>
                    </HStack>
                  </Box>
                </FormControl>
              )}

              {section === "store" && (
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <StoreImagePicker
                    label="Logo"
                    value={store.logoUrl}
                    type="logo"
                    isUploading={uploadingImage === "logo"}
                    disabled={saving || Boolean(uploadingImage)}
                    onUpload={handleStoreImageUpload}
                    onRemove={
                      store.logoUrl
                        ? () => handleRemoveImage("logoUrl", "Logo")
                        : undefined
                    }
                  />

                  <StoreImagePicker
                    label="Ícone"
                    value={store.iconUrl}
                    type="icon"
                    isUploading={uploadingImage === "icon"}
                    disabled={saving || Boolean(uploadingImage)}
                    onUpload={handleStoreImageUpload}
                    onRemove={
                      store.iconUrl
                        ? () => handleRemoveImage("iconUrl", "Ícone")
                        : undefined
                    }
                  />
                </SimpleGrid>
              )}

              {section === "store" && (
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <StoreImagePicker
                    label="Banner para desktop"
                    value={store.bannerUrl}
                    type="banner"
                    isUploading={uploadingImage === "banner"}
                    disabled={saving || Boolean(uploadingImage)}
                    onUpload={handleStoreImageUpload}
                    onRemove={
                      store.bannerUrl
                        ? () => handleRemoveImage("bannerUrl", "Banner desktop")
                        : undefined
                    }
                    wide
                  />
                  <StoreImagePicker
                    label="Banner para celular (opcional)"
                    value={store.bannerMobileUrl}
                    type="banner-mobile"
                    isUploading={uploadingImage === "banner-mobile"}
                    disabled={saving || Boolean(uploadingImage)}
                    onUpload={handleStoreImageUpload}
                    onRemove={
                      store.bannerMobileUrl
                        ? () =>
                            handleRemoveImage(
                              "bannerMobileUrl",
                              "Banner mobile",
                            )
                        : undefined
                    }
                    mobile
                  />
                </SimpleGrid>
              )}

              {section === "payments" && (
                <Box borderTopWidth="1px" borderColor="gray.100" pt={6}>
                  <Stack spacing={5}>
                    <Box>
                      <Heading size="md" mb={1}>Formas de recebimento</Heading>
                      <Text color="gray.600" fontSize="sm">
                        Gerencie os pagamentos disponíveis no checkout.
                      </Text>
                    </Box>
                    <Box borderWidth="1px" borderColor="gray.200" borderRadius="xl"
                      bg="white" p={{ base: 4, sm: 5 }}>
                      <HStack justify="space-between" align="start" spacing={4}>
                        <Text fontWeight="semibold">Mercado Pago</Text>
                        <Switch
                          colorScheme="brand"
                          isChecked={mercadoPagoConfigured && store.mercadoPagoEnabled}
                          isDisabled={!isCompletePlan || !mercadoPagoConfigured}
                          onChange={(event) => updateField("mercadoPagoEnabled", event.target.checked)}
                          aria-label="Ativar recebimentos pelo Mercado Pago"
                        />
                      </HStack>
                      <Box mt={5} pt={4} borderTopWidth="1px" borderColor="gray.100">
                        {!isCompletePlan && (
                          <HStack mb={4} justify="space-between" flexWrap="wrap">
                            <Text color="gray.600" fontSize="sm">Disponível no plano Completo.</Text>
                            <Button as="a" href="/dashboard/plan" size="sm" variant="link" colorScheme="brand">
                              Ver plano Completo
                            </Button>
                          </HStack>
                        )}
                        <HStack align="start" spacing={3} bg="gray.50" p={3} borderRadius="lg">
                          <Icon as={SiMercadopago} color="brand.700" boxSize={6} />
                          <Box flex={1}>
                            <Text fontWeight="semibold" fontSize="sm">
                              {mercadoPagoConfigured ? "Conta conectada" : "Conta não conectada"}
                            </Text>
                            <Text color="gray.600" fontSize="sm">
                              {!mercadoPagoConfigured ? "Conecte uma conta para receber pagamentos."
                                : store.mercadoPagoEnabled ? "Recebimentos ativos no checkout."
                                  : "Recebimentos desativados. A conta continua conectada."}
                            </Text>
                          </Box>
                          {mercadoPagoConfigured && (
                            <Menu>
                              <MenuButton as={IconButton} type="button" size="sm" variant="ghost"
                                aria-label="Mais opções do Mercado Pago" icon={<FiMoreHorizontal />} />
                              <MenuList>
                                <MenuItem onClick={handleMercadoPagoConnect} isDisabled={!isCompletePlan || mercadoPagoConnecting}>
                                  Reconectar conta
                                </MenuItem>
                              </MenuList>
                            </Menu>
                          )}
                        </HStack>
                        {!mercadoPagoConfigured && isCompletePlan && (
                          <Button type="button" mt={4} colorScheme="brand"
                            onClick={handleMercadoPagoConnect} isLoading={mercadoPagoConnecting}
                            loadingText="Abrindo Mercado Pago">
                            Conectar Mercado Pago
                          </Button>
                        )}
                      </Box>
                    </Box>
                  </Stack>
                </Box>
              )}

              {section === "shipping" && (
                <Box borderTop="1px solid #eee" pt={6}>
                  <Stack spacing={5}>
                    <Box>
                      <Heading size="md" mb={1}>Formas de entrega</Heading>
                      <Text color="gray.600" fontSize="sm">
                        Escolha uma modalidade para configurar.
                      </Text>
                    </Box>
                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                      {[
                        { id: "pickup", title: "Retirada", icon: FiShoppingBag,
                          detail: store.pickupEnabled ? "Ativa" : "Desativada" },
                        { id: "local", title: "Entrega local", icon: FiMapPin,
                          detail: !isCompletePlan ? "Plano Completo" : store.localDeliveryEnabled ? "Ativa" : "Desativada" },
                        { id: "melhor", title: "Melhor Envio", icon: FiTruck,
                          detail: !isCompletePlan ? "Plano Completo" : !melhorEnvioConfigured ? "Não conectado"
                            : store.melhorEnvioEnabled ? "Ativo" : "Desativado" },
                      ].map(({ id, title, icon, detail }) => (
                        <Box
                          as="button"
                          type="button"
                          key={id}
                          aria-pressed={shippingTab === id}
                          textAlign="left"
                          borderWidth="1px"
                          borderColor={shippingTab === id ? "brand.500" : "gray.200"}
                          bg={shippingTab === id ? "brand.50" : "white"}
                          borderRadius="xl"
                          p={4}
                          transition="border-color 0.15s"
                          _hover={{ borderColor: "brand.400" }}
                          _focusVisible={{ outline: "2px solid", outlineColor: "brand.500" }}
                          onClick={() => setShippingTab(id)}
                        >
                          <HStack spacing={3}>
                            <Box
                              display="grid"
                              placeItems="center"
                              w={10}
                              h={10}
                              borderRadius="lg"
                              bg={shippingTab === id ? "brand.100" : "gray.100"}
                              color={shippingTab === id ? "brand.700" : "gray.600"}
                              flexShrink={0}
                            >
                              <Icon as={icon} boxSize={5} />
                            </Box>
                            <Box>
                              <Text fontWeight="semibold">{title}</Text>
                              <Text fontSize="sm" color="gray.600">{detail}</Text>
                            </Box>
                          </HStack>
                        </Box>
                      ))}
                    </SimpleGrid>
                    {shippingTab === "pickup" && (
                    <Box
                      borderWidth="1px"
                      borderColor={
                        store.pickupEnabled ? "brand.200" : "gray.200"
                      }
                      borderRadius="xl"
                      bgColor={"white"}
                      p={{ base: 3, sm: 5 }}
                    >
                      <HStack justify="space-between" align="start" spacing={4}>
                        <Box>
                          <Text fontWeight="semibold">Retirada na loja</Text>
                        </Box>
                        <Switch
                          colorScheme="brand"
                          isChecked={store.pickupEnabled}
                          onChange={(event) =>
                            updateField("pickupEnabled", event.target.checked)
                          }
                          aria-label="Permitir retirada na loja"
                        />
                      </HStack>
                      {store.pickupEnabled && (
                        <Stack
                          spacing={3}
                          mt={5}
                          pt={4}
                          borderTopWidth="1px"
                          borderColor="gray.100"
                        >
                          <Text fontSize="sm" fontWeight="medium">
                            Endereço para retirada
                          </Text>
                          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                            <FormControl isRequired>
                              <FormLabel>CEP</FormLabel>
                              <Input
                                value={store.pickupAddress.zip}
                                placeholder="00000-000"
                                inputMode="numeric"
                                onChange={(event) =>
                                  setStore((current) => ({
                                    ...current,
                                    pickupAddress: {
                                      ...current.pickupAddress,
                                      zip: maskCep(event.target.value),
                                    },
                                  }))
                                }
                                onBlur={(event) =>
                                  lookupPickupAddress(event.target.value)
                                }
                                focusBorderColor="#1f633c"
                              />
                              {pickupCepLoading && (
                                <Text fontSize="xs" color="gray.500" mt={1}>
                                  Consultando CEP…
                                </Text>
                              )}
                            </FormControl>
                            <FormControl isRequired>
                              <FormLabel>Rua / avenida</FormLabel>
                              <Input
                                value={store.pickupAddress.street}
                                onChange={(event) =>
                                  setStore((current) => ({
                                    ...current,
                                    pickupAddress: {
                                      ...current.pickupAddress,
                                      street: event.target.value,
                                    },
                                  }))
                                }
                                focusBorderColor="#1f633c"
                              />
                            </FormControl>
                            <FormControl isRequired>
                              <FormLabel>Número</FormLabel>
                              <Input
                                value={store.pickupAddress.number}
                                onChange={(event) =>
                                  setStore((current) => ({
                                    ...current,
                                    pickupAddress: {
                                      ...current.pickupAddress,
                                      number: event.target.value,
                                    },
                                  }))
                                }
                                focusBorderColor="#1f633c"
                              />
                            </FormControl>
                            <FormControl isRequired>
                              <FormLabel>Bairro</FormLabel>
                              <Input
                                value={store.pickupAddress.district}
                                onChange={(event) =>
                                  setStore((current) => ({
                                    ...current,
                                    pickupAddress: {
                                      ...current.pickupAddress,
                                      district: event.target.value,
                                    },
                                  }))
                                }
                                focusBorderColor="#1f633c"
                              />
                            </FormControl>
                            <FormControl isRequired>
                              <FormLabel>Cidade</FormLabel>
                              <Input
                                value={store.pickupAddress.city}
                                onChange={(event) =>
                                  setStore((current) => ({
                                    ...current,
                                    pickupAddress: {
                                      ...current.pickupAddress,
                                      city: event.target.value,
                                    },
                                  }))
                                }
                                focusBorderColor="#1f633c"
                              />
                            </FormControl>
                            <FormControl isRequired>
                              <FormLabel>UF</FormLabel>
                              <Input
                                value={store.pickupAddress.state}
                                maxLength={2}
                                textTransform="uppercase"
                                onChange={(event) =>
                                  setStore((current) => ({
                                    ...current,
                                    pickupAddress: {
                                      ...current.pickupAddress,
                                      state: event.target.value
                                        .toUpperCase()
                                        .replace(/[^A-Z]/g, ""),
                                    },
                                  }))
                                }
                                focusBorderColor="#1f633c"
                              />
                            </FormControl>
                            <FormControl>
                              <FormLabel>
                                Ponto de referência{" "}
                                <Text
                                  as="span"
                                  color="gray.500"
                                  fontWeight="normal"
                                >
                                  (opcional)
                                </Text>
                              </FormLabel>
                              <Input
                                value={store.pickupAddress.reference}
                                onChange={(event) =>
                                  setStore((current) => ({
                                    ...current,
                                    pickupAddress: {
                                      ...current.pickupAddress,
                                      reference: event.target.value,
                                    },
                                  }))
                                }
                                focusBorderColor="#1f633c"
                              />
                            </FormControl>
                          </SimpleGrid>
                        </Stack>
                      )}
                    </Box>
                    )}

                    {shippingTab === "local" && (
                    <Box
                      borderWidth="1px"
                      borderColor={
                        store.localDeliveryEnabled ? "brand.200" : "gray.200"
                      }
                      borderRadius="xl"
                      bgColor={"white"}
                      p={{ base: 3, sm: 5 }}
                    >
                      {!isCompletePlan && (
                        <HStack
                          mb={4}
                          justify="space-between"
                          align="center"
                          flexWrap="wrap"
                        >
                          <Text fontSize="sm" color="gray.600">
                            Entrega local está disponível no plano Completo.
                          </Text>
                          <Button
                            as="a"
                            href="/dashboard/plan"
                            size="sm"
                            variant="link"
                            colorScheme="brand"
                          >
                            Ver plano Completo
                          </Button>
                        </HStack>
                      )}
                      <Box
                        as="fieldset"
                        disabled={!isCompletePlan}
                        border="0"
                        m={0}
                        p={0}
                        minW={0}
                        opacity={!isCompletePlan ? 0.6 : 1}
                      >
                        <HStack
                          justify="space-between"
                          align="start"
                          spacing={4}
                        >
                          <Box>
                            <Text fontWeight="semibold">Entrega local</Text>
                          </Box>
                          <Switch
                            colorScheme="brand"
                            isChecked={store.localDeliveryEnabled}
                            onChange={(event) =>
                              updateField(
                                "localDeliveryEnabled",
                                event.target.checked,
                              )
                            }
                            aria-label="Permitir entrega local"
                          />
                        </HStack>
                        {store.localDeliveryEnabled && (
                          <Stack
                            spacing={4}
                            mt={5}
                            pt={4}
                            borderTopWidth="1px"
                            borderColor="gray.100"
                          >
                            <SimpleGrid
                              columns={{ base: 1, md: 2 }}
                              spacing={4}
                            >
                              <FormControl isRequired>
                                <FormLabel>CEP de saída dos pedidos</FormLabel>
                                <Input
                                  value={store.shippingOriginZip}
                                  placeholder="00000-000"
                                  inputMode="numeric"
                                  onChange={(event) =>
                                    updateField(
                                      "shippingOriginZip",
                                      maskCep(event.target.value),
                                    )
                                  }
                                  onBlur={(event) =>
                                    lookupDeliveryOrigin(event.target.value)
                                  }
                                  focusBorderColor="#1f633c"
                                />
                                {originCepLoading && (
                                  <Text fontSize="xs" color="gray.500" mt={1}>
                                    Consultando CEP…
                                  </Text>
                                )}
                                {originAddressPreview && (
                                  <Text fontSize="xs" color="gray.600" mt={1}>
                                    {originAddressPreview}
                                  </Text>
                                )}
                              </FormControl>
                              <FormControl>
                                <FormLabel>Prazo estimado</FormLabel>
                                <Input
                                  value={store.localDeliveryEta}
                                  placeholder="Ex: 1 a 3 dias úteis ou A combinar"
                                  onChange={(event) =>
                                    updateField(
                                      "localDeliveryEta",
                                      event.target.value,
                                    )
                                  }
                                  focusBorderColor="#1f633c"
                                />
                              </FormControl>
                              <FormControl>
                                <FormLabel>Frete grátis acima de</FormLabel>
                                <MoneyInput
                                  min={0}
                                  value={store.freeShippingMinAmount}
                                  onChange={(value) =>
                                    updateField("freeShippingMinAmount", value)
                                  }
                                  focusBorderColor="#1f633c"
                                />
                                <Text fontSize="xs" color="gray.500" mt={1}>
                                  Só vale para endereços dentro da área
                                  atendida.
                                </Text>
                              </FormControl>
                            </SimpleGrid>
                            <Box
                              borderWidth="1px"
                              borderColor="gray.200"
                              borderRadius="lg"
                              p={4}
                            >
                              <Stack
                                direction={{ base: "column", sm: "row" }}
                                justify="space-between"
                                align={{ base: "stretch", sm: "start" }}
                                spacing={3}
                                mb={3}
                              >
                                <Box minW={0}>
                                  <Text fontWeight="semibold">
                                    Faixas por distância
                                  </Text>
                                  <Text fontSize="sm" color="gray.600">
                                    A distância é aproximada em linha reta, a
                                    partir do CEP de saída.
                                  </Text>
                                </Box>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  leftIcon={<FiPlus />}
                                  width={{ base: "full", sm: "auto" }}
                                  flexShrink={0}
                                  onClick={() =>
                                    updateField("deliveryDistanceRanges", [
                                      ...(store.deliveryDistanceRanges || []),
                                      { maxDistanceKm: "", fee: 0 },
                                    ])
                                  }
                                >
                                  Adicionar faixa
                                </Button>
                              </Stack>
                              <Stack spacing={3}>
                                {(store.deliveryDistanceRanges || []).map(
                                  (range, index) => (
                                    <SimpleGrid
                                      key={index}
                                      columns={{ base: 1, md: 2 }}
                                      spacing={3}
                                      alignItems="end"
                                    >
                                      <FormControl isRequired minW={0}>
                                        <FormLabel fontSize="sm">
                                          Até quantos km?
                                        </FormLabel>
                                        <Input
                                          type="number"
                                          min="0.1"
                                          step="0.1"
                                          value={range.maxDistanceKm ?? ""}
                                          placeholder="Ex: 5"
                                          onChange={(event) =>
                                            updateField(
                                              "deliveryDistanceRanges",
                                              store.deliveryDistanceRanges.map(
                                                (item, itemIndex) =>
                                                  itemIndex === index
                                                    ? {
                                                        ...item,
                                                        maxDistanceKm:
                                                          event.target.value,
                                                      }
                                                    : item,
                                              ),
                                            )
                                          }
                                        />
                                      </FormControl>
                                      <HStack align="end" minW={0}>
                                        <FormControl isRequired minW={0}>
                                          <FormLabel fontSize="sm">
                                            Preço (R$)
                                          </FormLabel>
                                          <MoneyInput
                                            min="0"
                                            value={range.fee}
                                            onChange={(fee) =>
                                              updateField(
                                                "deliveryDistanceRanges",
                                                store.deliveryDistanceRanges.map(
                                                  (item, itemIndex) =>
                                                    itemIndex === index
                                                      ? { ...item, fee }
                                                      : item,
                                                ),
                                              )
                                            }
                                          />
                                        </FormControl>
                                        <IconButton
                                          type="button"
                                          flexShrink={0}
                                          aria-label="Remover faixa"
                                          icon={<FiTrash2 />}
                                          variant="ghost"
                                          colorScheme="red"
                                          onClick={() =>
                                            updateField(
                                              "deliveryDistanceRanges",
                                              store.deliveryDistanceRanges.filter(
                                                (_, itemIndex) =>
                                                  itemIndex !== index,
                                              ),
                                            )
                                          }
                                        />
                                      </HStack>
                                    </SimpleGrid>
                                  ),
                                )}
                                {store.deliveryDistanceRanges.length === 0 && (
                                  <Text fontSize="sm" color="gray.500">
                                    Adicione ao menos uma faixa, por exemplo:
                                    até 5 km por R$ 8,00.
                                  </Text>
                                )}
                              </Stack>
                            </Box>
                          </Stack>
                        )}
                      </Box>
                    </Box>
                    )}

                    {shippingTab === "melhor" && (
                    <Box
                      borderWidth="1px"
                      borderColor={
                        melhorEnvioConfigured ? "brand.200" : "gray.200"
                      }
                      borderRadius="xl"
                      bgColor={"white"}
                      p={{ base: 3, sm: 5 }}
                    >
                      {!isCompletePlan && (
                        <HStack
                          mb={4}
                          justify="space-between"
                          align="center"
                          flexWrap="wrap"
                        >
                          <Text fontSize="sm" color="gray.600">
                            Melhor Envio está disponível no plano Completo.
                          </Text>
                          <Button
                            as="a"
                            href="/dashboard/plan"
                            size="sm"
                            variant="link"
                            colorScheme="brand"
                          >
                            Ver plano Completo
                          </Button>
                        </HStack>
                      )}
                      <Box
                        as="fieldset"
                        disabled={!isCompletePlan}
                        border="0"
                        m={0}
                        p={0}
                        minW={0}
                        opacity={!isCompletePlan ? 0.6 : 1}
                      >
                        <HStack justify="space-between" align="start" spacing={4}>
                          <Box>
                            <Text fontWeight="semibold">Melhor Envio</Text>
                          </Box>
                          <Switch
                            colorScheme="brand"
                            isChecked={melhorEnvioConfigured && store.melhorEnvioEnabled}
                            isDisabled={!isCompletePlan || !melhorEnvioConfigured}
                            onChange={(event) => updateField("melhorEnvioEnabled", event.target.checked)}
                            aria-label="Ativar frete pelo Melhor Envio"
                          />
                        </HStack>
                          <Box
                            mt={5}
                            pt={4}
                            borderTopWidth="1px"
                            borderColor="gray.100"
                          >
                            <HStack align="start" spacing={3} bg="gray.50" p={3} borderRadius="lg">
                              <Icon as={melhorEnvioConfigured ? FiCheckCircle : FiTruck}
                                color={melhorEnvioConfigured ? "green.600" : "gray.500"} boxSize={5} mt={0.5} />
                              <Box flex={1}>
                                <Text fontWeight="semibold" fontSize="sm">
                                  {melhorEnvioConfigured ? "Conta conectada" : "Conta não conectada"}
                                </Text>
                                <Text color="gray.600" fontSize="sm">
                                  {melhorEnvioConfigured
                                    ? store.melhorEnvioEnabled
                                      ? "Cotação de frete disponível no checkout."
                                      : "Frete desativado. A conta continua conectada."
                                    : "Conecte sua conta para oferecer cotação de transportadoras."}
                                </Text>
                              </Box>
                              {melhorEnvioConfigured && (
                                <Menu>
                                  <MenuButton
                                    as={IconButton}
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    aria-label="Mais opções do Melhor Envio"
                                    icon={<FiMoreHorizontal />}
                                  />
                                  <MenuList>
                                    <MenuItem onClick={handleMelhorEnvioConnect}>
                                      Reconectar conta
                                    </MenuItem>
                                  </MenuList>
                                </Menu>
                              )}
                            </HStack>
                            {melhorEnvioConfigured && (
                              <ShippingOrigin
                                address={store.melhorEnvioOriginAddress}
                                onSave={(address) => {
                                  updateField("melhorEnvioOriginAddress", address);
                                  setSavedStore((current) => current && ({
                                    ...current,
                                    melhorEnvioOriginAddress: address,
                                  }));
                                }}
                              />
                            )}
                            {!melhorEnvioConfigured && <Button
                              type="button"
                              mt={4}
                              leftIcon={<Icon as={FiTruck} boxSize={5} />}
                              colorScheme="brand"
                              variant="solid"
                              onClick={handleMelhorEnvioConnect}
                              isLoading={melhorEnvioConnecting}
                              loadingText="Abrindo Melhor Envio"
                              width={{ base: "full", sm: "auto" }}
                              whiteSpace="normal"
                              height="auto"
                              minH="40px"
                              py={2}
                            >
                              Conectar Melhor Envio
                            </Button>}
                          </Box>
                      </Box>
                    </Box>
                    )}
                  </Stack>
                </Box>
              )}

                <Box
                  borderWidth="1px"
                  borderColor={section === "shipping" ? "gray.200" : "brand.200"}
                  borderRadius="xl"
                  bgColor={"white"}
                  p={{ base: 3, sm: 5 }}
                  mt={3}
                >
                  <Stack
                    direction={{ base: "column", sm: "row" }}
                    justify="space-between"
                    align={{ base: "stretch", sm: "center" }}
                    spacing={3}
                  >
                    <Box minW={0}>
                      <Text fontWeight="semibold">
                        {section === "payments" ? "Configuração de recebimentos" : section === "shipping" ? "Configuração de frete" : "Pronto para atualizar?"}
                      </Text>
                      <Text color="gray.500" fontSize="sm">
                        {section === "payments"
                          ? "Salva a configuração de recebimentos."
                          : section === "shipping"
                            ? "Salva as opções de entrega da loja."
                            : "Salva dados, contato e imagens."}
                      </Text>
                    </Box>
                    <Button
                      type="submit"
                      leftIcon={<FiSave />}
                      colorScheme="brand"
                      color="white"
                      isLoading={saving}
                      isDisabled={Boolean(uploadingImage) || !hasChanges}
                      flexShrink={0}
                      width={{ base: "full", sm: "auto" }}
                    >
                      {section === "payments" ? "Salvar recebimentos" : section === "shipping" ? "Salvar frete" : "Salvar loja"}
                    </Button>
                  </Stack>
                </Box>
            </Stack>
          </Box>
        </Stack>
      </Box>
    </SidebarWithHeader>
  );
};

const StoreImagePicker = ({
  label,
  value,
  type,
  isUploading,
  disabled,
  onUpload,
  onRemove,
  wide = false,
  mobile = false,
}) => {
  const inputId = `store-image-${type}`;
  const isDefaultAsset = [
    "logos/local",
    "banners/local",
    "banners/local_mobile",
  ].includes(value);
  const hasPreview = Boolean(value) && !isDefaultAsset;
  const previewUrl = value
    ? value.match(/^https?:\/\//i)
      ? value
      : `/${value.replace(/^\/+/, "").replace(/\.png$/i, "")}.png`
    : "";

  return (
    <FormControl>
      <FormLabel>{label}</FormLabel>
      <Box
        border="1px solid #e2e8f0"
        borderRadius="md"
        overflow="hidden"
        backgroundColor="gray.50"
        width="100%"
      >
        <Box
          width="100%"
          height={"180px"}
          display="flex"
          alignItems="center"
          justifyContent="center"
          overflow="hidden"
          backgroundColor={"white"}
        >
          {hasPreview ? (
            <Box
              width={mobile ? "180px" : "100%"}
              height="100%"
              flexShrink={0}
              overflow="hidden"
              borderRadius={"none"}
              boxShadow={"none"}
            >
              <Image
                src={previewUrl}
                alt={label}
                fallback={
                  <Text color="gray.600" fontSize="sm" textAlign="center">
                    Prévia indisponível
                  </Text>
                }
                width="100%"
                height="100%"
                objectFit={mobile ? "cover" : wide ? "cover" : "contain"}
                objectPosition="center"
                display="block"
              />
            </Box>
          ) : (
            <Stack alignItems="center" color="gray.500" spacing={2}>
              <FiImage size={24} />
              <Text fontSize="sm">Nenhuma imagem enviada</Text>
            </Stack>
          )}
        </Box>

        <Box padding={3}>
          <Input
            id={inputId}
            type="file"
            accept={PHOTO_TYPES}
            disabled={disabled}
            display="none"
            onChange={(event) => {
              onUpload(type, event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <Button
            as="label"
            htmlFor={inputId}
            leftIcon={<FiUpload />}
            isLoading={isUploading}
            loadingText="Enviando imagem…"
            isDisabled={disabled}
            width="full"
            cursor="pointer"
          >
            Escolher imagem
          </Button>
          <HStack
            mt={2}
            minH="8"
            justify="space-between"
            align="center"
            spacing={2}
          >
            <Text fontSize="xs" color="gray.600" lineHeight="short">
              {mobile
                ? "Recomendado: imagem quadrada (proporção 1:1), ideal para telas pequenas."
                : wide
                  ? "Recomendado: faixa horizontal (proporção 2,15:1), usada no banner desktop."
                  : type === "icon"
                    ? "Recomendado: imagem quadrada (proporção 1:1), de preferência em PNG."
                    : "Recomendado: imagem horizontal com fundo transparente (proporção aproximada 3:1)."}
            </Text>
            {onRemove && (
              <Button
                size="xs"
                variant="link"
                colorScheme="red"
                flexShrink={0}
                onClick={onRemove}
                type="button"
                isDisabled={disabled}
              >
                Remover
              </Button>
            )}
          </HStack>
        </Box>
      </Box>
    </FormControl>
  );
};

export default StoreSettings;
