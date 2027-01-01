import { isAvailableQuote, quoteCents } from "@/lib/shippingQuote";
import { linePrice, priceToCents } from "@/lib/cartPrices";
import { rememberCheckoutCart } from "@/lib/checkout-cart";
import { whatsappNumber as normalizeWhatsapp } from "@/lib/whatsapp";
import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  createMercadoPagoCheckout,
  findAddressByCep,
  getCustomerByEmail,
  updateCustomer,
  getLocalDeliveryQuote,
  getMelhorEnvioQuote,
} from "@/lib/client";
import { toast } from "react-hot-toast";
import { useShoppingCart } from "@/hooks/use-shopping-cart";
import { useRouter } from "next/router";
import { useAuth } from "@/components/Context/authContext";
import Link from "next/link";
import { Customer } from "@/types/CustomerTypes";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiChevronRight,
  FiShoppingBag,
  FiUser,
  FiTruck,
  FiMapPin,
} from "react-icons/fi";
import CheckoutSummary from "@/components/checkoutSummary";
import useStoreInfo from "@/hooks/use-store-info";
import { formatCurrency } from "@/lib/utils";
import { SiMercadopago } from "react-icons/si";
import Spinner from "@/components/spinner";
import {
  isGuestCheckoutDraftComplete,
  isValidCpf,
  readGuestCheckoutDraft,
  saveGuestCheckoutDraft,
} from "@/lib/guestCheckout";
import CheckoutStepper from "@/components/checkoutStepper";
import { GoogleLoginButton } from "@/components/googleLoginButton";
import {
  CheckoutStepCard,
  CheckoutStepFooter,
} from "@/components/checkoutStepLayout";

const Checkout = () => {
  const router = useRouter();
  const { cartDetails, cartCount } = useShoppingCart();
  const [hasMounted, setHasMounted] = useState(false);
  const [checkoutAccessResolved, setCheckoutAccessResolved] = useState(false);
  const { customer: signedInCustomer, loginWithGoogle } = useAuth();
  const storeInfo = useStoreInfo();
  const paymentConfigured = storeInfo?.mercadoPagoConfigured === true;
  const isWhatsAppOnly = Boolean(storeInfo && !paymentConfigured);
  const customer = paymentConfigured ? signedInCustomer : null;
  const whatsapp = normalizeWhatsapp(storeInfo?.whatsapp);
  const [frete, setFrete] = useState(0);
  const [deliveryQuote, setDeliveryQuote] = useState<any>(null);
  const [melhorEnvioQuotes, setMelhorEnvioQuotes] = useState<any[]>([]);
  const [melhorEnvioQuoteLoading, setMelhorEnvioQuoteLoading] = useState(false);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [shippingMethod, setShippingMethod] = useState("");
  const [shippingLabel, setShippingLabel] = useState("");
  const [shippingManuallySelected, setShippingManuallySelected] =
    useState(false);
  const [customerDataStatus, setCustomerDataStatus] = useState<
    "idle" | "loading" | "loaded" | "error"
  >("idle");
  const [customerDataEmail, setCustomerDataEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [guestContact, setGuestContact] = useState({
    name: "",
    email: "",
    phone: "",
    cpf: "",
  });
  const [guestContactError, setGuestContactError] = useState("");
  const [invalidField, setInvalidField] = useState("");
  const [editingContact, setEditingContact] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const startedCheckout = useRef(false);
  const googleCheckoutLogin = useRef(false);
  const [googleLoginError, setGoogleLoginError] = useState("");
  const [guestAddress, setGuestAddress] = useState({
    zip: "",
    street: "",
    number: "",
    district: "",
    city: "",
    state: "",
    reference: "",
  });
  const [zipAttempt, setZipAttempt] = useState(0);
  const [shippingZipLookup, setShippingZipLookup] = useState(false);
  const [shippingZipLookupError, setShippingZipLookupError] = useState("");
  const [verifiedShippingZip, setVerifiedShippingZip] = useState("");
  const [guestDraftLoaded, setGuestDraftLoaded] = useState(false);
  const [requestedStep, setCheckoutStep] = useState<1 | 2 | 3>(1);
  const checkoutStep =
    isWhatsAppOnly && requestedStep === 1 ? 2 : requestedStep;
  const [savingAddress, setSavingAddress] = useState(false);
  const [editingAddress, setEditingAddress] = useState(false);
  const [deliverySubstep, setDeliverySubstep] = useState<"method" | "address">(
    "method",
  );
  const [totalPrice, setTotalPrice] = useState(0);
  const [discountPrice, setDiscountPrice] = useState(0);
  const [fullCustomer, setFullCustomer] = useState<Customer>({
    id: 0,
    name: "",
    email: "",
    password: "",
    phone: "",
    cpf: "",
    addresses: [
      {
        zip: "",
        street: "",
        number: 0,
        district: "",
        city: "",
        state: "",
        reference: "",
      },
    ],
  });
  const fetchCustomers = useCallback(() => {
    if (!customer?.username) {
      return;
    }
    const email = customer.username;
    setCustomerDataEmail(email);
    setCustomerDataStatus("loading");
    getCustomerByEmail(customer.username)
      .then((res) => {
        setFullCustomer(res.data);
        setGuestContact({
          name: res.data.name || "",
          email: res.data.email || "",
          phone: res.data.phone || "",
          cpf: res.data.cpf || "",
        });
        const savedAddress = res.data.addresses?.[0];
        if (savedAddress) {
          setGuestAddress({
            zip: savedAddress.zip || "",
            street: savedAddress.street || "",
            number: savedAddress.number ? String(savedAddress.number) : "",
            district: savedAddress.district || "",
            city: savedAddress.city || "",
            state: savedAddress.state || "",
            reference: savedAddress.reference || "",
          });
        }
        setCustomerDataEmail(email);
        setCustomerDataStatus("loaded");
      })
      .catch(() => {
        setCustomerDataStatus("error");
      });
  }, [customer?.username]);

  const fetchProducts = useCallback(() => {
    const { total, fullPrice } = Object.entries(cartDetails).reduce(
      (acc, [_, product]) => {
        acc.total += linePrice(product);
        acc.fullPrice += priceToCents(product.price) * product.quantity;

        return acc;
      },
      { total: 0, fullPrice: 0 },
    );

    setTotalPrice(fullPrice);
    setDiscountPrice(total);
  }, [cartDetails]);

  useEffect(() => {
    // A browser restoring this page from the payment provider may keep its React state.
    const onReturn = () => setLoading(false);
    window.addEventListener("pageshow", onReturn);
    return () => window.removeEventListener("pageshow", onReturn);
  }, []);

  useEffect(() => {
    setHasMounted(true);
    if (!paymentConfigured) {
      setGuestDraftLoaded(isWhatsAppOnly);
      return;
    }
    if (customer?.username) {
      fetchCustomers();
      setGuestDraftLoaded(true);
    } else {
      const draft = readGuestCheckoutDraft();
      setGuestContact({
        name: draft.name,
        email: draft.email,
        phone: draft.phone,
        cpf: draft.cpf,
      });
      setGuestAddress(draft.address);
      setGuestDraftLoaded(true);
    }
  }, [customer?.username, fetchCustomers, paymentConfigured, isWhatsAppOnly]);

  useEffect(() => {
    if (!hasMounted || !router.isReady || !storeInfo) return;
    setCheckoutAccessResolved(true);
  }, [customer, hasMounted, router, isWhatsAppOnly, storeInfo]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const pickupEnabled = storeInfo?.pickupEnabled === true;
  const localDeliveryEnabled = Boolean(
    storeInfo?.localDeliveryEnabled &&
    storeInfo.shippingOriginZip?.replace(/\D/g, "").length === 8 &&
    storeInfo.deliveryDistanceRanges?.length,
  );
  const canShip = localDeliveryEnabled || storeInfo?.melhorEnvioConfigured;

  const freeShippingMinAmount = storeInfo?.freeShippingMinAmount || 0;
  const localDeliveryEta = String(storeInfo?.localDeliveryEta || "").trim();
  const localDeliveryEtaLabel = /^\d+(?:[,.]\d+)?$/.test(localDeliveryEta)
    ? `${localDeliveryEta} dias úteis`
    : localDeliveryEta;
  const isFreeLocalDelivery = Boolean(
    deliveryQuote?.available &&
    deliveryQuote.fee === 0 &&
    freeShippingMinAmount > 0 &&
    discountPrice >= freeShippingMinAmount,
  );
  const freeShippingRemaining = Math.max(
    freeShippingMinAmount - discountPrice,
    0,
  );
  const freeShippingProgress =
    freeShippingMinAmount > 0
      ? Math.min((discountPrice / freeShippingMinAmount) * 100, 100)
      : 0;
  const pickupAddress = storeInfo?.pickupAddress;
  const melhorEnvioOriginAddress = storeInfo?.melhorEnvioOriginAddress;
  const melhorEnvioOriginZip = (
    storeInfo?.melhorEnvioOriginZip ||
    melhorEnvioOriginAddress?.zip ||
    ""
  ).replace(/\D/g, "");
  const pickupAddressConfigured = Boolean(
    pickupAddress?.zip?.trim() &&
    pickupAddress?.street?.trim() &&
    pickupAddress?.number?.trim() &&
    pickupAddress?.district?.trim() &&
    pickupAddress?.city?.trim() &&
    pickupAddress?.state?.trim(),
  );
  const canPickup = pickupEnabled && pickupAddressConfigured;
  const pickupAddressLabel = pickupAddressConfigured
    ? `${pickupAddress?.street}, ${pickupAddress?.number} · ${pickupAddress?.district}, ${pickupAddress?.city} - ${pickupAddress?.state} · CEP ${pickupAddress?.zip}`
    : "Retirada indisponível no momento.";

  const customerProfileLoading =
    Boolean(customer?.username) &&
    (customerDataEmail !== customer.username ||
      customerDataStatus === "idle" ||
      customerDataStatus === "loading");
  const customerProfileError =
    Boolean(customer?.username) &&
    customerDataEmail === customer.username &&
    customerDataStatus === "error";

  useEffect(() => {
    if (!paymentConfigured || !guestDraftLoaded || customer) return;
    saveGuestCheckoutDraft({ ...guestContact, address: guestAddress });
  }, [
    paymentConfigured,
    guestDraftLoaded,
    customer,
    guestContact,
    guestAddress,
  ]);

  const melhorEnvioOptions = useMemo(
    () =>
      storeInfo?.melhorEnvioConfigured
        ? melhorEnvioQuotes.map((quote) => ({
            method: `melhor_envio:${quote.id}`,
            label: quote.name || quote.company?.name || "Transportadora",
            description: quote.delivery_range
              ? `${quote.delivery_range.min} a ${quote.delivery_range.max} dias úteis.`
              : "Entrega no CEP informado.",
            fee: quoteCents(quote),
            quoteToken: quote.kiziQuoteToken,
          }))
        : [],
    [storeInfo?.melhorEnvioConfigured, melhorEnvioQuotes],
  );

  const shippingOptions = useMemo(
    () =>
      [
        pickupEnabled && pickupAddressConfigured
          ? {
              method: "pickup",
              label: "Retirada na loja",
              description: "Retire seu pedido diretamente com a loja.",
              fee: 0,
              available: pickupAddressConfigured,
            }
          : null,
        localDeliveryEnabled
          ? {
              method: "local_delivery",
              label: "Entrega local",
              description: localDeliveryEtaLabel
                ? `Prazo: ${localDeliveryEtaLabel}.`
                : "Entrega combinada pela loja.",
              fee: deliveryQuote?.available ? deliveryQuote.fee : 0,
            }
          : null,
        ...melhorEnvioOptions,
      ].filter(Boolean) as {
        method: string;
        label: string;
        description: string;
        fee: number;
        available?: boolean;
        quoteToken?: string;
      }[],
    [
      pickupEnabled,
      pickupAddressConfigured,
      localDeliveryEnabled,
      deliveryQuote?.available,
      deliveryQuote?.fee,
      localDeliveryEtaLabel,
      melhorEnvioOptions,
    ],
  );
  const selectedShippingOption = useMemo(
    () =>
      shippingOptions.find((option) => option.method === shippingMethod) ||
      shippingOptions[0],
    [shippingOptions, shippingMethod],
  );
  const shouldShowFreeShippingProgress =
    localDeliveryEnabled &&
    selectedShippingOption?.method === "local_delivery" &&
    deliveryQuote?.available &&
    !quoteLoading &&
    freeShippingMinAmount > 0;
  const requiresDeliveryAddress = Boolean(
    selectedShippingOption && selectedShippingOption.method !== "pickup",
  );
  const showShippingMethodStep =
    deliverySubstep === "method" || !requiresDeliveryAddress;
  const hasText = (value?: string | null) => Boolean(value && value.trim());
  const formatCep = (value?: string | null) => {
    const digits = String(value || "")
      .replace(/\D/g, "")
      .slice(0, 8);
    return digits.length > 5
      ? `${digits.slice(0, 5)}-${digits.slice(5)}`
      : digits;
  };
  const maskCpf = (value?: string) => {
    const digits = (value || "").replace(/\D/g, "");
    return digits.length === 11
      ? `•••.•••.•••-${digits.slice(-2)}`
      : "não informado";
  };
  const address = guestAddress;
  const currentShippingZip = String(address?.zip || "").replace(/\D/g, "");
  const hasValidShippingZip =
    currentShippingZip.length === 8 &&
    verifiedShippingZip === currentShippingZip &&
    !shippingZipLookup &&
    !shippingZipLookupError;

  useEffect(() => {
    const zip = String(address?.zip || "").replace(/\D/g, "");
    setVerifiedShippingZip("");
    if (zip.length !== 8) {
      setShippingZipLookup(false);
      setShippingZipLookupError("");
      return;
    }

    let active = true;
    setShippingZipLookup(true);
    setShippingZipLookupError("");
    findAddressByCep(zip)
      .then((response) => {
        if (!active) return;
        if (response.data?.erro) {
          setShippingZipLookupError(
            "CEP não encontrado. Confira e tente novamente.",
          );
          return;
        }
        setVerifiedShippingZip(zip);
        setGuestAddress((current) =>
          current.zip.replace(/\D/g, "") === zip
            ? {
                ...current,
                street: current.street || response.data.logradouro || "",
                district: current.district || response.data.bairro || "",
                city: current.city || response.data.localidade || "",
                state: current.state || response.data.uf || "",
              }
            : current,
        );
      })
      .catch(() => {
        if (active)
          setShippingZipLookupError(
            "Não foi possível consultar o CEP. Tente novamente.",
          );
      })
      .finally(() => {
        if (active) setShippingZipLookup(false);
      });

    return () => {
      active = false;
    };
  }, [customer, customer?.username, address?.zip, zipAttempt]);
  useEffect(() => {
    if (
      !localDeliveryEnabled ||
      !hasValidShippingZip ||
      !address?.zip ||
      discountPrice <= 0
    ) {
      setDeliveryQuote(null);
      setQuoteLoading(false);
      return;
    }
    let active = true;
    setDeliveryQuote(null);
    setQuoteLoading(true);
    getLocalDeliveryQuote(address.zip, Math.round(discountPrice))
      .then((response) => {
        if (active) {
          const quote = response.data;
          setDeliveryQuote({
            ...quote,
            message: quote.available
              ? null
              : quote.message === "Este endereço está fora da área de entrega."
                ? quote.message
                : "Não foi possível calcular a entrega para este CEP.",
          });
        }
      })
      .catch(() => {
        if (active)
          setDeliveryQuote({
            available: false,
            message: "Não foi possível calcular a entrega para este CEP.",
          });
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    localDeliveryEnabled,
    hasValidShippingZip,
    address?.zip,
    discountPrice,
    storeInfo?.domain,
  ]);
  useEffect(() => {
    if (
      !storeInfo?.melhorEnvioConfigured ||
      !hasValidShippingZip ||
      !address?.zip ||
      discountPrice <= 0
    ) {
      setMelhorEnvioQuoteLoading(false);
      setMelhorEnvioQuotes([]);
      return;
    }
    if (melhorEnvioOriginZip.length !== 8) {
      setMelhorEnvioQuotes([]);
      setMelhorEnvioQuoteLoading(false);
      return;
    }
    const items = Object.values(cartDetails).map((product: any) => ({
      productId: Number(product.productId || String(product.id).split(":")[0]),
      variationId: product.variationId || null,
      quantity: product.quantity,
    }));
    let active = true;
    setMelhorEnvioQuotes([]);
    setMelhorEnvioQuoteLoading(true);
    getMelhorEnvioQuote({
      destinationZip: address.zip.replace(/\D/g, ""),
      items,
    })
      .then((response) => {
        if (!active) return;
        const quotes = Array.isArray(response.data) ? response.data : [];
        const availableQuotes = quotes.filter(isAvailableQuote);
        setMelhorEnvioQuotes(availableQuotes);
      })
      .catch(() => {
        if (active) {
          setMelhorEnvioQuotes([]);
        }
      })
      .finally(() => {
        if (active) setMelhorEnvioQuoteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    storeInfo?.melhorEnvioConfigured,
    hasValidShippingZip,
    melhorEnvioOriginZip,
    address?.zip,
    discountPrice,
    cartDetails,
  ]);
  useEffect(() => {
    if (shippingMethod === "local_delivery" && deliveryQuote?.available)
      setFrete(deliveryQuote.fee);
    else if (shippingMethod?.startsWith("melhor_envio:")) {
      setFrete(selectedShippingOption?.fee || 0);
    } else if (
      shippingMethod === "pickup" ||
      shippingMethod === "local_delivery"
    )
      setFrete(0);
  }, [shippingMethod, deliveryQuote, selectedShippingOption?.fee]);
  const missingCheckoutFields = [
    paymentConfigured &&
    !customer &&
    !isGuestCheckoutDraftComplete({ ...guestContact, address: guestAddress })
      ? "dados do comprador"
      : null,
    requiresDeliveryAddress && !hasValidShippingZip
      ? shippingZipLookup
        ? "aguarde a validação do CEP"
        : "CEP válido"
      : null,
    requiresDeliveryAddress && (!address || !hasText(address.zip))
      ? "CEP"
      : null,
    requiresDeliveryAddress && (!address || !hasText(address.street))
      ? "rua"
      : null,
    requiresDeliveryAddress &&
    (!address ||
      !Number.isInteger(Number(address.number)) ||
      Number(address.number) <= 0)
      ? "número"
      : null,
    requiresDeliveryAddress && (!address || !hasText(address.district))
      ? "bairro"
      : null,
    requiresDeliveryAddress && (!address || !hasText(address.city))
      ? "cidade"
      : null,
    requiresDeliveryAddress && !/^[a-z]{2}$/i.test(address?.state || "")
      ? "UF"
      : null,
  ].filter(Boolean) as string[];
  const canFinalizeOrder =
    cartCount > 0 &&
    !customerProfileLoading &&
    !customerProfileError &&
    missingCheckoutFields.length === 0 &&
    shippingOptions.length > 0;
  const hasValidDeliveryQuote =
    !requiresDeliveryAddress ||
    (hasValidShippingZip &&
      (selectedShippingOption?.method !== "local_delivery" ||
        (deliveryQuote?.available && !quoteLoading)));
  const hasValidSelectedShipping = selectedShippingOption?.method?.startsWith(
    "melhor_envio:",
  )
    ? Boolean(selectedShippingOption.quoteToken)
    : selectedShippingOption?.method !== "pickup" || pickupAddressConfigured;
  const canProceedWithSelectedShipping =
    canFinalizeOrder && hasValidDeliveryQuote && hasValidSelectedShipping;
  const customerContactIsComplete = Boolean(
    hasText(fullCustomer.name) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(fullCustomer.email || "")) &&
    String(fullCustomer.phone || "").replace(/\D/g, "").length >= 10 &&
    String(fullCustomer.phone || "").replace(/\D/g, "").length <= 15 &&
    isValidCpf(String(fullCustomer.cpf || "")),
  );
  const guestContactIsComplete = isGuestCheckoutDraftComplete({
    ...guestContact,
    address: guestAddress,
  });
  const canContinueFromContact =
    isWhatsAppOnly ||
    (customer ? customerContactIsComplete : guestContactIsComplete);

  const handleGoogleCheckoutLogin = useCallback(
    async (credential: string) => {
      googleCheckoutLogin.current = true;
      setGoogleLoginError("");
      setSavingContact(true);
      try {
        await loginWithGoogle(credential);
      } catch {
        googleCheckoutLogin.current = false;
        setGoogleLoginError(
          "Não foi possível entrar com Google. Tente novamente.",
        );
      } finally {
        setSavingContact(false);
      }
    },
    [loginWithGoogle],
  );

  useEffect(() => {
    if (!googleCheckoutLogin.current || !customer || customerProfileLoading)
      return;
    if (customerProfileError) return;
    googleCheckoutLogin.current = false;
    if (customerContactIsComplete) {
      setCheckoutStep(2);
      setDeliverySubstep("method");
    } else {
      setEditingContact(true);
    }
  }, [
    customer,
    customerProfileLoading,
    customerProfileError,
    customerContactIsComplete,
  ]);

  useEffect(() => {
    if (!router.isReady || startedCheckout.current || !guestDraftLoaded) return;
    if (customer && customerProfileLoading) return;
    startedCheckout.current = true;
    if (customer && customerContactIsComplete && !router.query.step) {
      setCheckoutStep(2);
    }
  }, [
    router.isReady,
    router.query.step,
    guestDraftLoaded,
    customer,
    customerProfileLoading,
    customerContactIsComplete,
  ]);

  useEffect(() => {
    if (!router.isReady) return;
    const requestedStep = Array.isArray(router.query.step)
      ? router.query.step[0]
      : router.query.step;
    if (requestedStep !== "2") return;
    if (!guestDraftLoaded || (customer && customerProfileLoading)) return;

    if (!canContinueFromContact) {
      setCheckoutStep(1);
      setDeliverySubstep("method");
      return;
    }

    setCheckoutStep(2);
    setDeliverySubstep(
      router.query.substep === "address" ? "address" : "method",
    );
  }, [
    router.isReady,
    router.query.step,
    router.query.substep,
    guestDraftLoaded,
    customer,
    customerProfileLoading,
    canContinueFromContact,
  ]);

  useEffect(() => {
    if (checkoutStep !== 2 || !guestDraftLoaded) return;
    if (customer && customerProfileLoading) return;
    if (canContinueFromContact) return;

    setCheckoutStep(1);
    setDeliverySubstep("method");
  }, [
    checkoutStep,
    guestDraftLoaded,
    customer,
    customerProfileLoading,
    canContinueFromContact,
  ]);

  const canContinueFromShippingMethod =
    canContinueFromContact &&
    shippingOptions.length > 0 &&
    !customerProfileLoading &&
    !customerProfileError &&
    hasValidDeliveryQuote &&
    hasValidSelectedShipping;
  const selectedDeliveryBlocked =
    selectedShippingOption?.method === "local_delivery" &&
    !hasValidDeliveryQuote;
  const shippingPriceLabel =
    selectedShippingOption?.method !== "local_delivery"
      ? selectedShippingOption?.method?.startsWith("melhor_envio:")
        ? formatCurrency(selectedShippingOption.fee)
        : "Grátis"
      : quoteLoading
        ? "Calculando…"
        : deliveryQuote?.available
          ? deliveryQuote.fee > 0
            ? formatCurrency(deliveryQuote.fee)
            : "Grátis"
          : "Indisponível";
  const buildCheckoutRequest = useCallback(
    () => ({
      saleRequest: {
        saleItemRequests: Object.entries(cartDetails).map(
          ([_, product]: [any, any]) => ({
            productId: Number(product.productId || product.id),
            variationId: product.variationId || null,
            quantity: product.quantity,
          }),
        ),
        customerEmail: customer
          ? fullCustomer.email
          : guestContact.email.trim(),
        paymentMethod: "MERCADO_PAGO",
        shippingFee: frete,
        shippingMethod,
        shippingZip: requiresDeliveryAddress ? address?.zip : null,
        shippingQuote: shippingMethod.startsWith("melhor_envio:")
          ? JSON.stringify({
              method: selectedShippingOption.method,
              label: selectedShippingOption.label,
              fee: selectedShippingOption.fee,
            })
          : null,
        shippingQuoteToken: shippingMethod.startsWith("melhor_envio:")
          ? selectedShippingOption?.quoteToken
          : null,
        guestCustomer: customer
          ? null
          : {
              name: guestContact.name.trim(),
              email: guestContact.email.trim(),
              phone: guestContact.phone,
              cpf: guestContact.cpf,
            },
        guestShippingAddress: requiresDeliveryAddress
          ? {
              zip: guestAddress.zip,
              street: guestAddress.street,
              number: guestAddress.number ? Number(guestAddress.number) : null,
              district: guestAddress.district,
              city: guestAddress.city,
              state: guestAddress.state,
              reference: guestAddress.reference,
            }
          : null,
      },
    }),
    [
      cartDetails,
      customer,
      fullCustomer.email,
      guestContact,
      guestAddress,
      frete,
      shippingMethod,
      address?.zip,
      requiresDeliveryAddress,
      selectedShippingOption,
    ],
  );

  useEffect(() => {
    if (!hasMounted || !storeInfo || shippingOptions.length === 0) return;
    const currentOption = shippingOptions.find(
      (option) => option.method === shippingMethod,
    );
    const freeDeliveryOption = shippingOptions.find(
      (option) => option.method === "local_delivery",
    );
    const firstSelectableOption = shippingOptions.find(
      (option) => option.method !== "pickup" || pickupAddressConfigured,
    );
    const nextOption =
      checkoutStep === 2 &&
      !shippingManuallySelected &&
      isFreeLocalDelivery &&
      freeDeliveryOption
        ? freeDeliveryOption
        : currentOption &&
            (currentOption.method !== "pickup" || pickupAddressConfigured)
          ? currentOption
          : firstSelectableOption || shippingOptions[0];
    setShippingMethod(nextOption.method);
    setShippingLabel(nextOption.label);
    setFrete(nextOption.fee);
  }, [
    hasMounted,
    storeInfo,
    shippingMethod,
    deliveryQuote,
    pickupEnabled,
    pickupAddressConfigured,
    localDeliveryEnabled,
    checkoutStep,
    isFreeLocalDelivery,
    shippingManuallySelected,
    shippingOptions,
  ]);

  if (!hasMounted || !checkoutAccessResolved) {
    return null;
  }
  if (!storeInfo) return null;
  const buildWhatsAppMessage = () => {
    const items = Object.values(cartDetails)
      .map((product: any) => {
        const variation =
          product.variationLabel &&
          !product.name.includes(product.variationLabel)
            ? ` (${product.variationLabel})`
            : "";
        return `- ${product.quantity}x ${product.name}${variation} · ${formatCurrency(linePrice(product))}`;
      })
      .join("\n");
    const addressText =
      requiresDeliveryAddress && address
        ? `\nEndereço: ${address.street}, ${address.number} - ${address.district}, ${address.city} - ${address.state} - CEP ${address.zip}${address.reference ? "\nReferência: " + address.reference : ""}`
        : "";
    const pickupText =
      selectedShippingOption?.method === "pickup"
        ? `\nEndereço para retirada: ${pickupAddressLabel}${pickupAddress?.reference ? `\nReferência: ${pickupAddress.reference}` : ""}`
        : "";
    return [
      `Olá, ${storeInfo.name}! Gostaria de fazer este pedido:`,
      items,
      `Recebimento: ${selectedShippingOption.label} - ${shippingPriceLabel}${addressText}${pickupText}`,
      `Total estimado: ${formatCurrency(discountPrice + frete)}`,
      "Podemos confirmar a disponibilidade e combinar o pagamento?",
      `https://${storeInfo.domain}`,
    ].join("\n\n");
  };

  const handleFinalizeSale = async () => {
    if (!canProceedWithSelectedShipping) {
      toast.error(
        shippingOptions.length === 0
          ? "Nenhuma forma de entrega está disponível no momento."
          : cartCount === 0
            ? "Seu carrinho está vazio."
            : requiresDeliveryAddress && !hasValidDeliveryQuote
              ? quoteLoading
                ? "Aguarde o cálculo do frete."
                : deliveryQuote?.message ||
                  "Este endereço está fora da área de entrega. Escolha retirada ou informe outro CEP."
              : selectedShippingOption?.method === "pickup" &&
                  !pickupAddressConfigured
                ? "A retirada está indisponível no momento. Escolha outra forma de entrega."
                : "Complete seus dados antes de seguir para o pagamento.",
      );
      return;
    }

    setLoading(true);
    try {
      const checkoutRequest = buildCheckoutRequest();
      const response = await createMercadoPagoCheckout(checkoutRequest);
      if (!response.data.checkoutUrl)
        throw new Error(
          "O Mercado Pago não enviou o link de pagamento. Tente novamente.",
        );
      rememberCheckoutCart(response.data.saleId, cartDetails);
      window.location.assign(response.data.checkoutUrl);
    } catch {
      toast.error(
        "Não foi possível concluir o pedido agora. Confira os dados e tente novamente.",
      );
      setLoading(false);
    }
  };

  const handlePaymentClick = () => {
    handleFinalizeSale();
  };

  const contact = {
    name: guestContact.name.trim(),
    phone: guestContact.phone.trim(),
    cpf: guestContact.cpf,
  };
  const contactChanged = Boolean(
    customer &&
    (contact.name !== fullCustomer.name ||
      contact.phone !== fullCustomer.phone ||
      contact.cpf !== fullCustomer.cpf),
  );

  const handleGuestContactSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const form = event.currentTarget;
    const flag = (field: string, message: string) => {
      setInvalidField(field);
      setGuestContactError(message);
      form.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus();
    };
    if (!guestContact.name.trim()) {
      flag("name", "Informe seu nome.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestContact.email.trim())) {
      flag("email", "Confira o e-mail informado.");
      return;
    }
    if (!isValidCpf(guestContact.cpf)) {
      flag("cpf", "Confira os 11 números do CPF.");
      return;
    }
    const phoneLength = guestContact.phone.replace(/\D/g, "").length;
    if (phoneLength < 10 || phoneLength > 15) {
      flag("phone", "Informe um celular válido com DDD.");
      return;
    }
    setGuestContactError("");
    if (customer) {
      setSavingContact(true);
      try {
        if (contactChanged) {
          await updateCustomer(fullCustomer.id, contact);
          setFullCustomer((current) => ({ ...current, ...contact }));
        }
        setEditingContact(false);
      } catch {
        setGuestContactError(
          "Não foi possível salvar seus dados. Tente novamente.",
        );
        return;
      } finally {
        setSavingContact(false);
      }
    } else {
      saveGuestCheckoutDraft({ ...guestContact, address: guestAddress });
    }
    setDeliverySubstep("method");
    setCheckoutStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const nextAddress = {
    zip: currentShippingZip,
    street: address.street.trim(),
    number: Number(address.number),
    district: address.district.trim(),
    city: address.city.trim(),
    state: address.state.trim().toUpperCase(),
    reference: (address.reference || "").trim(),
  };
  const savedAddress = fullCustomer.addresses?.[0];
  const addressChanged = Boolean(
    customer &&
    (nextAddress.zip !== savedAddress?.zip?.replace(/\D/g, "") ||
      nextAddress.street !== savedAddress?.street ||
      nextAddress.number !== Number(savedAddress?.number) ||
      nextAddress.district !== savedAddress?.district ||
      nextAddress.city !== savedAddress?.city ||
      nextAddress.state !== savedAddress?.state?.toUpperCase() ||
      nextAddress.reference !== (savedAddress?.reference || "")),
  );

  async function confirmAddress() {
    if (!canProceedWithSelectedShipping || savingAddress) return;
    if (addressChanged) {
      setSavingAddress(true);
      try {
        await updateCustomer(fullCustomer.id, nextAddress);
        setFullCustomer((current) => ({
          ...current,
          addresses: [nextAddress],
        }));
      } catch {
        toast.error("Não foi possível salvar o endereço. Tente novamente.");
        return;
      } finally {
        setSavingAddress(false);
      }
    }
    handleStepChange(3);
  }

  const atAddress = checkoutStep === 2 && !showShippingMethodStep;
  const openAddress = () => {
    setEditingAddress(missingCheckoutFields.length > 0);
    setCheckoutStep(2);
    setDeliverySubstep("address");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStepChange = (step: 1 | 2 | 3) => {
    if (savingAddress && step !== 3) return;
    if (step === 3 && requiresDeliveryAddress && !atAddress) {
      if (canContinueFromShippingMethod) openAddress();
      return;
    }
    if (
      step === 1 ||
      (step === 2 && canContinueFromContact) ||
      (step === 3 && canProceedWithSelectedShipping)
    ) {
      setCheckoutStep(step);
      if (step === 2) setDeliverySubstep("method");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (cartCount === 0) {
    return (
      <section className="mx-auto mt-16 min-h-[70vh] w-full max-w-6xl px-4 py-6 sm:px-6 md:mt-28 md:py-12">
        <div className="mb-8">
          <h1 className="text-3xl font-semibold text-gray-950 md:text-4xl">
            Carrinho
          </h1>
          <p className="mt-2 text-base md:text-lg text-gray-600">
            Adicione produtos ao carrinho para revisar e finalizar sua compra.
          </p>
        </div>

        <section className="store-card px-5 py-12 text-center shadow-sm sm:px-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-purple-50 text-purple-600">
            <FiShoppingBag className="h-7 w-7" />
          </div>
          <h2 className="mt-5 text-2xl font-semibold text-gray-950">
            Seu carrinho está vazio
          </h2>
          <p className="mx-auto mt-2 max-w-md text-gray-600">
            Escolha seus produtos favoritos e volte aqui para confirmar o
            pedido.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-12 items-center justify-center rounded-xl bg-black-1000 px-6 font-semibold text-white transition hover:opacity-90"
          >
            Ver produtos
          </Link>
        </section>
      </section>
    );
  }

  if (isWhatsAppOnly && !whatsapp) {
    return (
      <section className="mx-auto max-w-xl px-5 py-32 text-center">
        <h1 className="text-2xl font-semibold text-gray-950">
          A loja ainda não está recebendo pedidos
        </h1>
        <p className="my-4 text-gray-600">
          Seus produtos continuam no carrinho. Volte mais tarde para concluir a
          compra.
        </p>
        <Link
          className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 text-white"
          href="/cart"
        >
          Voltar ao carrinho
        </Link>
      </section>
    );
  }

  const contactSummary = (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold text-ink">
          <FiUser aria-hidden />
          Contato
        </h2>
        <button
          type="button"
          onClick={() => {
            if (customer) setEditingContact(true);
            if (checkoutStep !== 1) handleStepChange(1);
          }}
          aria-label="Editar contato"
          className="checkout-edit"
        >
          Editar
        </button>
      </div>
      <div className="space-y-1 break-words text-sm text-muted">
        <p className="font-medium text-ink">
          {customer ? fullCustomer.name : guestContact.name}
        </p>
        <p>{customer ? fullCustomer.email : guestContact.email}</p>
        <p>
          {customer ? fullCustomer.phone : guestContact.phone} · CPF{" "}
          {maskCpf(customer ? fullCustomer.cpf : guestContact.cpf)}
        </p>
      </div>
    </>
  );

  const showFee =
    checkoutStep > 1 &&
    selectedShippingOption &&
    selectedShippingOption.available !== false &&
    hasValidDeliveryQuote &&
    hasValidSelectedShipping;
  return (
    <main className="mx-auto mt-16 min-h-[55vh] w-full max-w-6xl px-4 py-6 sm:px-6 md:mt-28 md:py-10">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {checkoutStep === 1
            ? "Seus dados"
            : checkoutStep === 2
              ? deliverySubstep === "address" && requiresDeliveryAddress
                ? "Endereço de entrega"
                : "Como quer receber?"
              : isWhatsAppOnly
                ? "Revisar pedido"
                : "Pagamento"}
        </h1>
        <CheckoutStepper
          currentStep={checkoutStep}
          onStepChange={handleStepChange}
          whatsapp={isWhatsAppOnly}
          requiresAddress={requiresDeliveryAddress}
          atAddress={atAddress}
          onAddress={openAddress}
        />
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-7">
        <div className="grid min-w-0 gap-4">
          {checkoutStep === 1 && (
            <>
              <CheckoutStepCard>
                {!customer && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
                  <div className="mb-5">
                    <div className="flex max-w-sm flex-col gap-3">
                      <h3 className="text-lg font-semibold text-gray-950">
                        Entrar com Google
                      </h3>
                      <GoogleLoginButton
                        onCredential={handleGoogleCheckoutLogin}
                      />
                    </div>
                    {googleLoginError && (
                      <p role="alert" className="mt-3 text-sm text-red-700">
                        {googleLoginError}
                      </p>
                    )}
                    <div className="mt-5 flex items-center gap-3 text-sm text-gray-500">
                      <span className="h-px flex-1 bg-gray-200" />
                      ou
                      <span className="h-px flex-1 bg-gray-200" />
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-gray-950">
                      Comprar como convidado
                    </h3>
                  </div>
                )}
                {!guestDraftLoaded ? (
                  <div
                    className="flex min-h-24 items-center justify-center gap-3 text-sm text-gray-600"
                    role="status"
                  >
                    <Spinner label="Preparando seus dados" /> Preparando seus
                    dados…
                  </div>
                ) : customer &&
                  (customerProfileLoading ||
                    customerProfileError ||
                    (!editingContact && customerContactIsComplete)) ? (
                  customerProfileLoading ? (
                    <div
                      className="flex min-h-24 items-center justify-center gap-3 text-sm text-gray-600"
                      role="status"
                    >
                      <Spinner label="Carregando seus dados" /> Carregando seus
                      dados de contato…
                    </div>
                  ) : customerProfileError ? (
                    <div
                      className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
                      role="alert"
                    >
                      <p>
                        Não foi possível carregar seus dados para esta compra.
                      </p>
                      <button
                        type="button"
                        onClick={fetchCustomers}
                        className="mt-3 rounded-lg bg-primary px-4 py-2 font-semibold text-white"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {contactSummary}
                      <CheckoutStepFooter
                        backAction={
                          <button
                            type="button"
                            onClick={() => router.push("/cart")}
                            className="inline-flex min-h-11 self-center items-center gap-2 text-sm font-medium text-muted hover:text-ink"
                          >
                            <FiArrowLeft aria-hidden="true" />
                            Voltar
                          </button>
                        }
                        nextAction={
                          <button
                            type="button"
                            onClick={() => handleStepChange(2)}
                            disabled={!customerContactIsComplete}
                            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600 sm:w-auto"
                          >
                            Continuar para entrega{" "}
                            <FiChevronRight className="ml-2" />
                          </button>
                        }
                      />
                    </div>
                  )
                ) : (
                  <form
                    onSubmit={handleGuestContactSubmit}
                    onChange={() => {
                      setGuestContactError("");
                      setInvalidField("");
                    }}
                    className="grid min-w-0 gap-4 sm:grid-cols-2"
                  >
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                      Nome completo
                      <input
                        autoComplete="name"
                        required
                        maxLength={255}
                        name="name"
                        aria-invalid={invalidField === "name"}
                        aria-describedby={
                          invalidField === "name" ? "contact-error" : undefined
                        }
                        value={guestContact.name}
                        onChange={(event) =>
                          setGuestContact({
                            ...guestContact,
                            name: event.target.value,
                          })
                        }
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none aria-invalid:border-red-600 focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                      E-mail
                      <input
                        type="email"
                        autoComplete="email"
                        readOnly={Boolean(customer)}
                        required
                        maxLength={255}
                        name="email"
                        aria-invalid={invalidField === "email"}
                        aria-describedby={
                          invalidField === "email" ? "contact-error" : undefined
                        }
                        value={guestContact.email}
                        onChange={(event) =>
                          setGuestContact({
                            ...guestContact,
                            email: event.target.value,
                          })
                        }
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none aria-invalid:border-red-600 focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                      Celular com DDD
                      <input
                        type="tel"
                        autoComplete="tel"
                        inputMode="tel"
                        required
                        minLength={10}
                        maxLength={20}
                        name="phone"
                        aria-invalid={invalidField === "phone"}
                        aria-describedby={
                          invalidField === "phone" ? "contact-error" : undefined
                        }
                        value={guestContact.phone}
                        onChange={(event) => {
                          setGuestContact({
                            ...guestContact,
                            phone: event.target.value,
                          });
                          setGuestContactError("");
                        }}
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none aria-invalid:border-red-600 focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                      CPF
                      <input
                        inputMode="numeric"
                        autoComplete="off"
                        required
                        maxLength={14}
                        placeholder="Somente números"
                        name="cpf"
                        aria-invalid={invalidField === "cpf"}
                        aria-describedby={
                          invalidField === "cpf" ? "contact-error" : undefined
                        }
                        value={guestContact.cpf}
                        onChange={(event) => {
                          setGuestContact({
                            ...guestContact,
                            cpf: event.target.value
                              .replace(/\D/g, "")
                              .slice(0, 11),
                          });
                          setGuestContactError("");
                        }}
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none aria-invalid:border-red-600 focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    {guestContactError && (
                      <p
                        id="contact-error"
                        className="text-sm font-medium text-red-700 sm:col-span-2"
                        role="alert"
                      >
                        {guestContactError}
                      </p>
                    )}
                    <CheckoutStepFooter
                      className="sm:col-span-2"
                      backAction={
                        <button
                          type="button"
                          onClick={() => router.push("/cart")}
                          className="inline-flex min-h-11 self-center items-center gap-2 text-sm font-medium text-muted hover:text-ink"
                        >
                          <FiArrowLeft aria-hidden="true" />
                          Voltar
                        </button>
                      }
                      nextAction={
                        <button
                          type="submit"
                          disabled={savingContact}
                          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover sm:w-auto"
                        >
                          {savingContact
                            ? "Salvando…"
                            : contactChanged
                              ? "Salvar e continuar"
                              : "Continuar para entrega"}
                          {!savingContact && (
                            <FiChevronRight className="ml-2" />
                          )}
                        </button>
                      }
                    />
                  </form>
                )}
              </CheckoutStepCard>
            </>
          )}
          {canShip && checkoutStep === 2 && showShippingMethodStep && (
            <CheckoutStepCard>
              <div className="max-w-xl">
                <label className="flex max-w-sm flex-col gap-1.5 text-sm font-medium text-gray-700">
                  CEP de entrega
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="00000-000"
                    value={formatCep(guestAddress.zip)}
                    onChange={(event) => {
                      const zip = event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 8);
                      if (zip === currentShippingZip) return;
                      setGuestAddress({
                        zip,
                        street: "",
                        number: "",
                        district: "",
                        city: "",
                        state: "",
                        reference: "",
                      });
                      setVerifiedShippingZip("");
                    }}
                    className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
                    maxLength={9}
                    pattern="[0-9]{5}-?[0-9]{3}"
                    aria-describedby="delivery-zip-help delivery-zip-status"
                    aria-invalid={Boolean(shippingZipLookupError)}
                  />
                  <span
                    id="delivery-zip-help"
                    className="text-xs font-normal text-gray-500"
                  >
                    {canPickup
                      ? "Só é necessário para receber em casa."
                      : "Digite os 8 números do CEP."}
                  </span>
                  <span
                    id="delivery-zip-status"
                    className={`min-h-5 text-xs font-normal ${shippingZipLookupError ? "text-amber-700" : "text-gray-500"}`}
                    role="status"
                  >
                    {shippingZipLookup ? (
                      <span className="inline-flex items-center gap-2">
                        <Spinner label="Validando CEP" /> Validando CEP…
                      </span>
                    ) : shippingZipLookupError ? (
                      shippingZipLookupError
                    ) : hasValidShippingZip ? (
                      "CEP confirmado."
                    ) : (
                      ""
                    )}
                  </span>
                </label>
                {shippingZipLookupError && (
                  <button
                    type="button"
                    className="min-h-11 text-sm font-semibold text-primary"
                    onClick={() => setZipAttempt((attempt) => attempt + 1)}
                  >
                    Consultar CEP novamente
                  </button>
                )}
              </div>
            </CheckoutStepCard>
          )}
          {customer &&
            checkoutStep === 2 &&
            showShippingMethodStep &&
            (customerProfileLoading ? (
              <div
                className="my-2 flex min-h-20 items-center justify-center gap-3 store-card p-5 text-sm text-gray-600 shadow-sm"
                role="status"
                aria-live="polite"
              >
                <Spinner label="Carregando seus dados" /> Carregando seus dados
                de contato e entrega…
              </div>
            ) : customerProfileError ? (
              <div
                className="my-2 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"
                role="alert"
              >
                <p>Não foi possível carregar seus dados para esta compra.</p>
                <button
                  type="button"
                  onClick={fetchCustomers}
                  className="self-start rounded-lg bg-primary px-4 py-2 font-semibold text-white"
                >
                  Tentar novamente
                </button>
              </div>
            ) : null)}
          <CheckoutStepCard
            className={
              checkoutStep === 2 &&
              showShippingMethodStep &&
              (canPickup || hasValidShippingZip || !canShip)
                ? "flex w-full flex-col gap-4"
                : "hidden"
            }
          >
            {!customerProfileLoading &&
              !customerProfileError &&
              !canPickup &&
              !canShip && (
                <div
                  className="mb-2 flex gap-3 rounded-xl border border-yellow-200 bg-yellow-50 p-4 text-yellow-900"
                  role="status"
                >
                  <FiAlertCircle className="mt-1 text-xl shrink-0" />
                  <div>
                    <p>
                      A loja ainda não oferece entrega ou retirada. Tente
                      novamente mais tarde.
                    </p>
                    <Link
                      href="/cart"
                      className="mt-2 inline-block font-medium underline"
                    >
                      Voltar ao carrinho
                    </Link>
                  </div>
                </div>
              )}
            <div
              className={
                checkoutStep === 2 &&
                showShippingMethodStep &&
                (canPickup || hasValidShippingZip)
                  ? ""
                  : "hidden"
              }
            >
              <div className="flex w-full flex-col justify-between items-stretch gap-2">
                <div className="flex w-full flex-col items-stretch justify-center gap-2">
                  <h2 className="font-semibold text-gray-950">
                    Opções de recebimento
                  </h2>
                  {shippingOptions.map((option) => (
                    <label
                      key={option.method}
                      className={`flex w-full flex-col gap-3 rounded-xl border p-4 transition ${selectedShippingOption?.method === option.method ? "border-primary bg-canvas ring-1 ring-primary" : "border-gray-200 bg-white hover:border-gray-300"} ${option.available === false ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                    >
                      <span className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="shipping"
                          value={option.method}
                          disabled={option.available === false}
                          onChange={() => {
                            setShippingManuallySelected(true);
                            setShippingMethod(option.method);
                            setShippingLabel(option.label);
                            setFrete(option.fee);
                          }}
                          checked={
                            selectedShippingOption?.method === option.method
                          }
                          className="mt-1 h-4 w-4 accent-primary"
                        />
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex flex-wrap items-center justify-between gap-2">
                            <strong>{option.label}</strong>
                            <strong className="text-sm">
                              {option.method === "local_delivery" &&
                              quoteLoading ? (
                                <span className="inline-flex items-center gap-2">
                                  <Spinner label="Calculando frete" />
                                  Calculando…
                                </span>
                              ) : option.method === "local_delivery" &&
                                !deliveryQuote?.available ? (
                                deliveryQuote?.available === false ? (
                                  "Indisponível"
                                ) : (
                                  "Consultar CEP"
                                )
                              ) : option.fee > 0 ? (
                                formatCurrency(option.fee)
                              ) : (
                                "Grátis"
                              )}
                            </strong>
                          </span>
                          {option.method !== "pickup" && (
                            <span className="text-sm text-muted">
                              {option.description}
                            </span>
                          )}
                          {option.method === "pickup" &&
                            selectedShippingOption?.method === "pickup" && (
                              <span className="break-words text-sm text-muted">
                                {pickupAddressLabel}
                                {pickupAddress?.reference &&
                                  " · " + pickupAddress.reference}
                              </span>
                            )}
                          {option.method === "local_delivery" &&
                            selectedShippingOption?.method ===
                              "local_delivery" &&
                            !quoteLoading &&
                            hasValidShippingZip &&
                            !deliveryQuote?.available && (
                              <span
                                role="status"
                                className="text-sm text-amber-800"
                              >
                                {deliveryQuote?.message ||
                                  "Confira o CEP de entrega."}
                              </span>
                            )}
                        </span>
                      </span>
                    </label>
                  ))}
                  {storeInfo?.melhorEnvioConfigured &&
                    melhorEnvioQuoteLoading && (
                      <p className="inline-flex items-center gap-2 text-sm text-gray-500">
                        <Spinner label="Calculando opções do Melhor Envio" />
                        Calculando opções de entrega…
                      </p>
                    )}
                  {hasValidShippingZip &&
                    !melhorEnvioQuoteLoading &&
                    !shippingOptions.length && (
                      <div
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                        role="status"
                      >
                        <span>Sem opções de entrega para este CEP.</span>
                        <button
                          type="button"
                          className="min-h-11 font-semibold text-primary"
                          onClick={() =>
                            setZipAttempt((attempt) => attempt + 1)
                          }
                        >
                          Consultar novamente
                        </button>
                      </div>
                    )}
                  {shouldShowFreeShippingProgress && (
                    <div className="mt-2 w-full rounded-xl border border-gray-100 bg-gray-50 p-4">
                      <div className="mb-2 flex flex-col gap-1 text-sm md:flex-row md:items-center md:justify-between">
                        <span className="font-semibold text-gray-800">
                          {isFreeLocalDelivery
                            ? "Você ganhou frete grátis na entrega local"
                            : `Faltam ${formatCurrency(
                                freeShippingRemaining,
                              )} para frete grátis`}
                        </span>
                        <span className="text-gray-500">
                          A partir de {formatCurrency(freeShippingMinAmount)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-black-1000 transition-all"
                          style={{ width: `${freeShippingProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                  <div className="mt-3 flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        deliverySubstep === "address"
                          ? setDeliverySubstep("method")
                          : isWhatsAppOnly
                            ? router.push("/cart")
                            : handleStepChange(1)
                      }
                      className="inline-flex min-h-11 self-center items-center gap-2 text-sm font-medium text-muted hover:text-ink"
                    >
                      <FiArrowLeft aria-hidden="true" />
                      <span className="sm:hidden">
                        {deliverySubstep === "address"
                          ? "Voltar às opções de entrega"
                          : isWhatsAppOnly
                            ? "Voltar ao carrinho"
                            : "Voltar para contato"}
                      </span>
                      <span className="hidden sm:inline">Voltar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepChange(3)}
                      disabled={!canContinueFromShippingMethod}
                      className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600 sm:w-auto"
                    >
                      {requiresDeliveryAddress
                        ? "Conferir endereço"
                        : isWhatsAppOnly
                          ? "Revisar pedido"
                          : "Continuar para pagamento"}
                      <FiChevronRight className="ml-2" />
                    </button>
                  </div>
                  {shippingOptions.length > 0 &&
                    !canContinueFromShippingMethod &&
                    hasValidShippingZip &&
                    !(
                      selectedDeliveryBlocked &&
                      deliveryQuote?.available === false
                    ) && (
                      <p className="text-sm text-amber-700" role="status">
                        {selectedDeliveryBlocked && quoteLoading
                          ? "Calculando a entrega…"
                          : !hasValidSelectedShipping
                            ? "Esta opção está indisponível no momento."
                            : "Aguarde a cotação de frete para continuar."}
                      </p>
                    )}
                </div>
              </div>
            </div>
          </CheckoutStepCard>
          {atAddress && (
            <CheckoutStepCard>
              <fieldset className="min-w-0" disabled={savingAddress}>
                <div className="mb-5 flex items-center justify-between gap-3 border-b border-line pb-4">
                  <div className="flex items-center gap-2 font-medium text-ink">
                    <FiMapPin aria-hidden /> CEP {formatCep(address.zip)}
                  </div>
                  <button
                    type="button"
                    className="checkout-edit"
                    onClick={() => handleStepChange(2)}
                  >
                    Alterar CEP
                  </button>
                </div>
                {!editingAddress && missingCheckoutFields.length === 0 ? (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 break-words text-sm leading-6 text-muted">
                      <h2 className="text-base font-semibold text-ink">
                        {address.street}, {address.number}
                      </h2>
                      {address.reference && <p>{address.reference}</p>}
                      <p>{address.district}</p>
                      <p>
                        {address.city} · {address.state}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="checkout-edit"
                      aria-label="Editar endereço"
                      onClick={() => setEditingAddress(true)}
                    >
                      Editar
                    </button>
                  </div>
                ) : (
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700 sm:col-span-2">
                      Rua ou avenida
                      <input
                        autoComplete="address-line1"
                        required
                        maxLength={255}
                        value={guestAddress.street}
                        onChange={(event) => {
                          setEditingAddress(true);
                          setGuestAddress({
                            ...guestAddress,
                            street: event.target.value,
                          });
                        }}
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none aria-invalid:border-red-600 focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                      Número
                      <input
                        autoComplete="address-line2"
                        required
                        inputMode="numeric"
                        value={guestAddress.number}
                        onChange={(event) => {
                          setEditingAddress(true);
                          setGuestAddress({
                            ...guestAddress,
                            number: event.target.value.replace(/\D/g, ""),
                          });
                        }}
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none aria-invalid:border-red-600 focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                      Bairro
                      <input
                        autoComplete="address-level3"
                        required
                        maxLength={120}
                        value={guestAddress.district}
                        onChange={(event) => {
                          setEditingAddress(true);
                          setGuestAddress({
                            ...guestAddress,
                            district: event.target.value,
                          });
                        }}
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none aria-invalid:border-red-600 focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                      Cidade
                      <input
                        autoComplete="address-level2"
                        required
                        maxLength={120}
                        value={guestAddress.city}
                        onChange={(event) => {
                          setEditingAddress(true);
                          setGuestAddress({
                            ...guestAddress,
                            city: event.target.value,
                          });
                        }}
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none aria-invalid:border-red-600 focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                      Estado (UF)
                      <input
                        autoComplete="address-level1"
                        required
                        maxLength={2}
                        value={guestAddress.state}
                        onChange={(event) => {
                          setEditingAddress(true);
                          setGuestAddress({
                            ...guestAddress,
                            state: event.target.value
                              .toUpperCase()
                              .replace(/[^A-Z]/g, ""),
                          });
                        }}
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 font-normal uppercase outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700 sm:col-span-2">
                      Complemento ou referência{" "}
                      <span className="font-normal text-gray-500">
                        (opcional)
                      </span>
                      <input
                        autoComplete="address-line2"
                        maxLength={255}
                        value={guestAddress.reference}
                        onChange={(event) => {
                          setEditingAddress(true);
                          setGuestAddress({
                            ...guestAddress,
                            reference: event.target.value,
                          });
                        }}
                        className="h-[var(--control-height)] w-full min-w-0 rounded-xl border border-gray-300 px-3 text-base font-normal outline-none aria-invalid:border-red-600 focus:border-primary focus:ring-2 focus:ring-primary/10"
                      />
                    </label>
                  </div>
                )}
                <CheckoutStepFooter
                  backAction={
                    <button
                      type="button"
                      onClick={() => handleStepChange(2)}
                      className="inline-flex min-h-11 self-center items-center gap-2 text-sm font-medium text-muted hover:text-ink"
                    >
                      <FiArrowLeft aria-hidden="true" />
                      Voltar
                    </button>
                  }
                  nextAction={
                    <button
                      type="button"
                      onClick={confirmAddress}
                      disabled={!canProceedWithSelectedShipping}
                      className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600 sm:w-auto"
                    >
                      {savingAddress
                        ? "Salvando…"
                        : addressChanged
                          ? "Salvar e continuar"
                          : isWhatsAppOnly
                            ? "Revisar pedido"
                            : "Continuar para pagamento"}{" "}
                      <FiChevronRight className="ml-2" />
                    </button>
                  }
                />
                {!canProceedWithSelectedShipping && (
                  <p className="mt-3 text-sm text-amber-700" role="status">
                    {missingCheckoutFields.includes("número") &&
                    guestAddress.number
                      ? "Informe um número de endereço válido."
                      : "Complete o endereço para continuar."}
                  </p>
                )}
              </fieldset>
            </CheckoutStepCard>
          )}
          {checkoutStep === 3 && (
            <div className="store-card min-w-0 divide-y divide-line px-5 sm:px-6">
              {paymentConfigured && (
                <section className="py-4">{contactSummary}</section>
              )}
              <section className="py-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 font-semibold text-ink">
                    <FiTruck aria-hidden />
                    {selectedShippingOption?.label ||
                      shippingLabel ||
                      "Entrega"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleStepChange(2)}
                    aria-label="Editar entrega"
                    className="checkout-edit"
                  >
                    Editar
                  </button>
                </div>
                <div>
                  {selectedShippingOption?.method === "pickup" ? (
                    <div className="mt-2 break-words text-sm leading-5 text-gray-600">
                      <p>{pickupAddressLabel}</p>
                      {pickupAddress?.reference && (
                        <p>Referência: {pickupAddress.reference}</p>
                      )}
                    </div>
                  ) : requiresDeliveryAddress && address ? (
                    <div className="mt-2 break-words text-sm leading-5 text-gray-600">
                      <p>
                        {address.street}, {address.number} · {address.district}
                      </p>
                      <p>
                        {address.city}/{address.state} · CEP{" "}
                        {formatCep(address.zip)}
                      </p>
                      {address.reference && (
                        <p>Referência: {address.reference}</p>
                      )}
                    </div>
                  ) : null}
                </div>
              </section>
            </div>
          )}
        </div>
        <aside
          className={`grid min-w-0 gap-4 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-32 ${checkoutStep < 3 ? "row-start-1" : ""}`}
        >
          <CheckoutSummary
            full={totalPrice}
            subtotal={discountPrice}
            final={checkoutStep === 3}
            estimated={isWhatsAppOnly}
            shipping={
              showFee && selectedShippingOption
                ? { label: selectedShippingOption.label, fee: frete }
                : undefined
            }
          />
          {checkoutStep === 3 && (
            <div className="grid gap-3">
              {!paymentConfigured && canProceedWithSelectedShipping && (
                <p className="text-center text-sm text-muted">
                  Combine o pagamento com a loja pelo WhatsApp.
                </p>
              )}
              {paymentConfigured && canProceedWithSelectedShipping ? (
                <button
                  type="button"
                  onClick={handlePaymentClick}
                  disabled={loading || !canProceedWithSelectedShipping}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#006daa] px-5 py-3 font-semibold text-white transition hover:bg-[#00598b] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  <SiMercadopago className="h-6 w-6" aria-hidden="true" />
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <Spinner label="Preparando pagamento" /> Preparando
                      pagamento…
                    </span>
                  ) : (
                    <>Pagar com Mercado Pago</>
                  )}
                </button>
              ) : !paymentConfigured && canProceedWithSelectedShipping ? (
                <a
                  href={
                    whatsapp
                      ? `https://api.whatsapp.com/send?phone=${whatsapp}&text=${encodeURIComponent(buildWhatsAppMessage())}`
                      : undefined
                  }
                  target="_blank"
                  rel="noreferrer"
                  onClick={(event) => {
                    if (!canProceedWithSelectedShipping || !whatsapp)
                      event.preventDefault();
                  }}
                  aria-disabled={!canProceedWithSelectedShipping || !whatsapp}
                  tabIndex={
                    !canProceedWithSelectedShipping || !whatsapp
                      ? -1
                      : undefined
                  }
                  className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-whatsapp px-5 py-3 font-semibold text-white sm:w-auto ${!canProceedWithSelectedShipping || !whatsapp ? "cursor-not-allowed opacity-50" : ""}`}
                >
                  Abrir WhatsApp <FiChevronRight className="text-lg" />
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="flex min-h-12 w-full items-center justify-center rounded-xl bg-gray-300 px-5 font-semibold text-gray-600 sm:w-auto"
                >
                  {customerProfileLoading
                    ? "Carregando seus dados…"
                    : customerProfileError
                      ? "Não foi possível carregar seu cadastro"
                      : selectedDeliveryBlocked
                        ? quoteLoading
                          ? "Calculando entrega…"
                          : "Entrega indisponível para este CEP"
                        : "Complete os dados para continuar"}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  requiresDeliveryAddress ? openAddress() : handleStepChange(2)
                }
                className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-medium text-muted hover:text-ink"
              >
                <FiArrowLeft aria-hidden />{" "}
                {requiresDeliveryAddress
                  ? "Voltar ao endereço"
                  : "Voltar à entrega"}
              </button>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
};

export default Checkout;
