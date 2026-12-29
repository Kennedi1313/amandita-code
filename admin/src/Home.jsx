import CancelOrder, { CancellationSummary } from "./components/CancelOrder.jsx";
import {
  fulfillment,
  getOrderAction,
  normalizeStatus,
  transitionCopy,
} from "./services/orderActions.js";
import ProductImage from "./components/product/ProductImage";
import { useEffect, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Divider,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  FormControl,
  FormLabel,
  Flex,
  Grid,
  GridItem,
  HStack,
  Icon,
  IconButton,
  Input,
  Progress,
  Select,
  SimpleGrid,
  Spinner,
  Switch,
  Stack,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tooltip,
  Tr,
  useBreakpointValue,
  useDisclosure,
} from "@chakra-ui/react";
import SidebarWithHeader from "./components/shared/SideBar.jsx";
import PageHeader from "./components/shared/PageHeader.jsx";
import { Link as RouterLink } from "react-router-dom";
import {
  getSales,
  getSalesOverview,
  reconcileMercadoPagoSales,
  getProducts,
  productsPictureUrl,
  updateSale,
  createMelhorEnvioLabel,
  printMelhorEnvioLabel,
  refreshMelhorEnvioTracking,
} from "./services/product-client.js";
import {
  getCustomerByEmail,
  getStoreInfo,
  getStorefrontUrl,
} from "./services/client.js";
import { useAuth } from "./components/context/AuthContext.jsx";
import {
  errorNotification,
  successNotification,
} from "./services/notification.js";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiEye,
  FiLayers,
  FiPackage,
  FiSearch,
  FiShoppingBag,
  FiTag,
  FiTruck,
  FiUser,
  FiX,
  FiFileText,
  FiPrinter,
} from "react-icons/fi";

const statusConfig = {
  PENDENTE: {
    label: "Pendente",
    colorScheme: "yellow",
    icon: FiClock,
  },
  APROVADO: {
    label: "Pago",
    colorScheme: "green",
    icon: FiCheckCircle,
  },
  PREPARANDO: {
    label: "Em separação",
    colorScheme: "blue",
    icon: FiPackage,
  },
  ENVIADO: {
    label: "Enviado",
    colorScheme: "orange",
    icon: FiTruck,
  },
  ENTREGUE: {
    label: "Entregue",
    colorScheme: "purple",
    icon: FiTruck,
  },
  CANCELANDO: { label: "Cancelando", colorScheme: "orange", icon: FiClock },
  CANCELADO: {
    label: "Cancelado",
    colorScheme: "red",
    icon: FiAlertCircle,
  },
  RECUSADO: {
    label: "Recusado",
    colorScheme: "red",
    icon: FiAlertCircle,
  },
};

const formatCurrencyFromCents = (amount = 0, currency = "BRL") =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount || 0) / 100);

const parsePriceToCents = (value) => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (value === null || value === undefined) {
    return null;
  }

  const digits = String(value).replace(/\D/g, "");
  if (!digits) {
    return null;
  }

  const cents = Number(digits);
  return Number.isFinite(cents) ? cents : null;
};

const getSaleItems = (sale) => sale?.items || sale?.saleItems || [];

const getItemsTotalCents = (sale) =>
  getSaleItems(sale).reduce((total, item) => {
    const price = parsePriceToCents(item.price) || 0;
    const quantity = Number(item.quantity || 0);
    return total + price * quantity;
  }, 0);

const getSaleAmounts = (sale) => {
  const itemsTotal = getItemsTotalCents(sale);
  const rawTotal = Number(sale?.totalPrice || 0);
  const totalIsInReais =
    rawTotal > 0 && (itemsTotal === 0 || rawTotal < itemsTotal);
  const totalCents = Number.isFinite(rawTotal)
    ? Math.max(itemsTotal, Math.round(rawTotal * (totalIsInReais ? 100 : 1)))
    : itemsTotal;

  return {
    itemsCents: itemsTotal,
    shippingCents: Math.max(0, totalCents - itemsTotal),
    totalCents,
  };
};

const formatDate = (dateString) => {
  const normalizedDate =
    dateString && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(dateString)
      ? `${dateString}Z`
      : dateString;
  const date = new Date(normalizedDate);
  return !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Fortaleza",
      })
    : "Data inválida";
};

const getStatusConfig = (status) =>
  statusConfig[normalizeStatus(status)] || {
    label: status || "Pendente",
    colorScheme: "gray",
    icon: FiClock,
  };

const StatusBadge = ({ status, sale }) => {
  const config = getStatusConfig(status);
  return (
    <Badge
      colorScheme={config.colorScheme}
      borderRadius="full"
      px={3}
      py={1}
      textTransform="none"
      fontSize="xs"
    >
      <HStack spacing={1.5}>
        <Icon as={config.icon} />
        <Text>
          {normalizeStatus(status) === "ENVIADO"
            ? fulfillment(sale).label
            : config.label}
        </Text>
      </HStack>
    </Badge>
  );
};

function formatDashboard(summary, periodDays) {
  const days = new Map(summary.days.map((day) => [day.date, day]));
  const start = new Date(summary.start + "T12:00:00");
  const chartDays = Array.from({ length: periodDays }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
    const label =
      periodDays === 7
        ? date
            .toLocaleDateString("pt-BR", { weekday: "short" })
            .replace(".", "")
        : index % 5 === 0
          ? String(date.getDate()).padStart(2, "0")
          : "";
    return { date, label, amount: days.get(key)?.amount || 0 };
  });
  const periodRevenue = summary.days.reduce((sum, day) => sum + day.amount, 0);
  const confirmed = summary.days.reduce((sum, day) => sum + day.confirmed, 0);
  return {
    ...summary,
    chartDays,
    periodRevenue,
    periodOrderCount: summary.days.reduce((sum, day) => sum + day.orders, 0),
    periodLabel: `Últimos ${periodDays} dias`,
    averageTicket: confirmed ? periodRevenue / confirmed : 0,
    maxDailyRevenue: Math.max(...chartDays.map((day) => day.amount)),
  };
}

const SalesDashboard = ({ view = "overview" }) => {
  const [visibleSales, setVisibleSales] = useState([]);
  const [totalSales, setTotalSales] = useState(0);
  const [dashboard, setDashboard] = useState(null);
  const [revision, setRevision] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const salesPageSize = 10;
  const salesPageCount = Math.ceil(totalSales / salesPageSize);
  const [setupData, setSetupData] = useState({
    store: null,
    profile: null,
    productsCount: 0,
  });
  const { customer } = useAuth();
  const [selectedSale, setSelectedSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reconcilingPayments, setReconcilingPayments] = useState(false);
  const [statusFilter, setStatusFilter] = useState("TODOS");
  const [search, setSearch] = useState("");
  const [salesPage, setSalesPage] = useState(0);
  const [dashboardPeriod, setDashboardPeriod] = useState("7d");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [generatingLabel, setGeneratingLabel] = useState(false);
  const [printingLabel, setPrintingLabel] = useState(false);
  const [refreshingTracking, setRefreshingTracking] = useState(false);
  const [useInvoice, setUseInvoice] = useState(false);
  const [invoiceKey, setInvoiceKey] = useState("");
  const [error, setError] = useState(null);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const saleDetailsDrawerSize = useBreakpointValue({ base: "full", md: "xl" });

  const fetchSales = () => setRevision((current) => current + 1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError(null);
      try {
        if (view === "overview") {
          const days = dashboardPeriod === "30d" ? 30 : 7;
          const summary = await getSalesOverview(days, controller.signal);
          if (!controller.signal.aborted)
            setDashboard(formatDashboard(summary, days));
        } else {
          const data = await getSales(
            salesPage,
            searchTerm,
            statusFilter,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          setVisibleSales(data.content);
          setTotalSales(data.totalElements);
          setSalesPage(Math.min(salesPage, Math.max(data.totalPages - 1, 0)));
        }
      } catch {
        if (!controller.signal.aborted)
          setError("Não foi possível carregar as vendas. Tente novamente.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [
    view,
    salesPage,
    searchTerm,
    statusFilter,
    dashboardPeriod,
    revision,
    customer?.username,
  ]);

  const fetchSetupData = async () => {
    if (!customer?.username) return;
    try {
      const [storeResponse, productsResponse, profileResponse] =
        await Promise.all([
          getStoreInfo(),
          getProducts(0),
          getCustomerByEmail(customer?.username),
        ]);

      setSetupData({
        store: storeResponse.data,
        profile: profileResponse.data,
        productsCount:
          productsResponse.data?.totalElements ||
          productsResponse.data?.content?.length ||
          0,
      });
    } catch (err) {
      console.log(err);
    }
  };

  const refreshSales = async (forceReload = true) => {
    let changed = false;
    setReconcilingPayments(true);
    try {
      const response = await reconcileMercadoPagoSales();
      const result = response.data;
      changed = result.reconciled > 0;
      if (result.pendingSales > 0) {
        if (result.failed > 0) {
          errorNotification(
            "Sincronização incompleta",
            `${result.failed} venda(s) não puderam ser consultadas. Tente atualizar novamente. IDs: ${result.failedSaleIds.join(", ")}`,
          );
        } else {
          successNotification(
            "Vendas sincronizadas",
            `${result.pendingSales} pendente(s) consultada(s): ${result.reconciled} atualizada(s), ${result.stillPending} ainda pendente(s) e ${result.notFound} sem pagamento localizado.`,
          );
        }
      }
    } catch (err) {
      errorNotification(
        "Falha na sincronização",
        err.response?.data?.message ||
          "Não foi possível consultar o Mercado Pago. Tente atualizar novamente.",
      );
    } finally {
      setReconcilingPayments(false);
    }
    if (forceReload || changed) fetchSales();
  };

  useEffect(() => {
    if (!customer?.username) return;
    refreshSales(false);
    if (view === "overview") fetchSetupData();
  }, [customer?.username, view]);

  function handleViewDetails(sale) {
    setSelectedSale(sale);
    onOpen();
  }

  const changeStatus = async (saleId, status, trackingCode = "") => {
    setUpdatingStatus(true);
    try {
      const response = await updateSale({
        saleId,
        status,
        trackingCode: trackingCode.trim() || null,
      });
      setSelectedSale(response.data);
      fetchSales();
      setError(null);
      successNotification(
        "Pedido atualizado",
        `Pedido #${saleId} atualizado com sucesso.`,
      );
      return true;
    } catch (err) {
      errorNotification(
        "Não foi possível atualizar o pedido",
        err.response?.data?.message ||
          "Confira o status do pedido e tente novamente.",
      );
      return false;
    } finally {
      setUpdatingStatus(false);
    }
  };

  const generateLabel = async (saleId, selectedInvoiceKey = "") => {
    setGeneratingLabel(true);
    try {
      const response = await createMelhorEnvioLabel(saleId, selectedInvoiceKey);
      setSelectedSale(response.data);
      fetchSales();
      successNotification(
        "Etiqueta gerada",
        "A etiqueta do Melhor Envio foi gerada.",
      );
    } catch (err) {
      const responseData = err.response?.data;
      const apiMessage =
        typeof responseData === "string"
          ? responseData
          : responseData?.message || responseData?.error;
      errorNotification(
        "Não foi possível gerar a etiqueta",
        apiMessage ||
          "Confira o endereço, a cotação e as dimensões dos produtos.",
      );
    } finally {
      setGeneratingLabel(false);
    }
  };

  const printLabel = async (saleId) => {
    setPrintingLabel(true);
    try {
      const response = await printMelhorEnvioLabel(saleId);
      setSelectedSale(response.data);
      if (response.data?.melhorEnvioLabelUrl)
        window.open(
          response.data.melhorEnvioLabelUrl,
          "_blank",
          "noopener,noreferrer",
        );
    } catch (err) {
      errorNotification(
        "Não foi possível imprimir a etiqueta",
        err.response?.data?.message || "Tente novamente.",
      );
    } finally {
      setPrintingLabel(false);
    }
  };

  const refreshTracking = async (saleId) => {
    setRefreshingTracking(true);
    try {
      const response = await refreshMelhorEnvioTracking(saleId);
      setSelectedSale(response.data);
      fetchSales();
      successNotification(
        "Rastreio atualizado",
        "O status do envio foi atualizado.",
      );
    } catch (err) {
      errorNotification(
        "Não foi possível atualizar o rastreio",
        err.response?.data?.message || "Tente novamente.",
      );
    } finally {
      setRefreshingTracking(false);
    }
  };

  const saveExternalTracking = async (saleId, trackingCode) => {
    try {
      const response = await updateSale({
        saleId,
        status: "ENVIADO",
        trackingCode: trackingCode.trim() || null,
      });
      setSelectedSale(response.data);
      fetchSales();
      successNotification(
        "Rastreio salvo",
        "O código de rastreio foi atualizado.",
      );
    } catch (err) {
      errorNotification(
        "Não foi possível salvar o rastreio",
        err.response?.data?.message || "Tente novamente.",
      );
    }
  };

  const selectedItems = getSaleItems(selectedSale);
  const selectedAddress = selectedSale?.shippingAddress;
  const selectedAmounts = getSaleAmounts(selectedSale);
  const selectedStatus = normalizeStatus(selectedSale?.status);
  const selectedAction = getOrderAction(selectedSale);
  const statusTransitionCopy = transitionCopy(selectedSale);
  const supportsTracking = fulfillment(selectedSale).tracking;
  const [isStatusDrawerOpen, setIsStatusDrawerOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState(null);
  const [externalTrackingCode, setExternalTrackingCode] = useState("");
  const [isGenerateLabelDrawerOpen, setIsGenerateLabelDrawerOpen] =
    useState(false);

  const handleRequestStatusChange = (saleId, newStatus) => {
    if (saleId !== selectedSale?.id || selectedAction.nextStatus !== newStatus)
      return;
    setPendingStatus(newStatus);
    setExternalTrackingCode(
      selectedSale?.externalTrackingCode ||
        selectedSale?.melhorEnvioTrackingCode ||
        "",
    );
    setIsStatusDrawerOpen(true);
  };

  return (
    <SidebarWithHeader>
      <Box maxW="7xl" mx="auto" px={{ base: 0, md: 6 }} py={{ base: 3, md: 8 }}>
        <PageHeader title={view === "overview" ? "Visão geral" : "Vendas"}>
          <Button
            variant="outline"
            onClick={() => {
              refreshSales();
              if (view === "overview") fetchSetupData();
            }}
            isLoading={loading || reconcilingPayments}
            alignSelf={{ base: "stretch", md: "auto" }}
          >
            Atualizar
          </Button>
        </PageHeader>

        {view === "overview" && (loading || (!dashboard && !error)) ? (
          <Box textAlign="center" mt={16}>
            <Spinner size="xl" color="brand.500" />
          </Box>
        ) : error ? (
          <Box
            bg="red.50"
            border="1px solid"
            borderColor="red.100"
            borderRadius="md"
            p={4}
            color="red.700"
          >
            {error}
          </Box>
        ) : (
          <Stack spacing={{ base: 3, md: 5 }}>
            {view === "overview" && (
              <>
                {setupData.store && <SetupChecklist setupData={setupData} />}
                <SimpleGrid
                  columns={{ base: 2, xl: 3 }}
                  spacing={{ base: 2, md: 4 }}
                >
                  <OverviewMetricCard
                    title="Vendas confirmadas"
                    value={formatCurrencyFromCents(dashboard.periodRevenue)}
                    description={dashboard.periodLabel}
                    icon={FiCreditCard}
                  />
                  <OverviewMetricCard
                    title="Pedidos criados"
                    value={dashboard.periodOrderCount}
                    description={dashboard.periodLabel}
                    icon={FiShoppingBag}
                  />
                  <OverviewMetricCard
                    title="Ticket médio"
                    value={formatCurrencyFromCents(dashboard.averageTicket)}
                    description={dashboard.periodLabel}
                    icon={FiTag}
                  />
                </SimpleGrid>

                <Grid
                  templateColumns={{
                    base: "1fr",
                    xl: "minmax(0, 1.7fr) minmax(320px, 1fr)",
                  }}
                  gap={{ base: 3, md: 5 }}
                >
                  <GridItem order={{ base: 2, xl: 1 }}>
                    <Box
                      bg="white"
                      border="1px solid"
                      borderColor="gray.100"
                      borderRadius="xl"
                      p={{ base: 4, md: 5 }}
                      h="full"
                    >
                      <Flex
                        direction={{ base: "column", sm: "row" }}
                        justify="space-between"
                        align={{ base: "stretch", sm: "flex-end" }}
                        gap={3}
                        mt={1}
                      >
                        <Text fontSize="lg" fontWeight="bold">
                          Vendas confirmadas
                        </Text>
                        <Flex align="center" justify="space-between" gap={3}>
                          <Select
                            size="sm"
                            width="145px"
                            aria-label="Período do gráfico de vendas"
                            value={dashboardPeriod}
                            onChange={(event) =>
                              setDashboardPeriod(event.target.value)
                            }
                          >
                            <option value="7d">Últimos 7 dias</option>
                            <option value="30d">Últimos 30 dias</option>
                          </Select>
                          <Text
                            fontSize="lg"
                            fontWeight="bold"
                            color="brand.700"
                            whiteSpace="nowrap"
                          >
                            {formatCurrencyFromCents(dashboard.periodRevenue)}
                          </Text>
                        </Flex>
                      </Flex>

                      <Flex
                        align="flex-end"
                        justify="space-between"
                        gap={dashboardPeriod === "30d" ? 0.5 : 2}
                        h="36"
                        mt={5}
                      >
                        {dashboard.chartDays.map((day) => {
                          const barHeight = dashboard.maxDailyRevenue
                            ? Math.max(
                                5,
                                Math.round(
                                  (day.amount / dashboard.maxDailyRevenue) *
                                    108,
                                ),
                              )
                            : 5;
                          return (
                            <Flex
                              key={day.date.toISOString()}
                              direction="column"
                              align="center"
                              justify="flex-end"
                              gap={dashboardPeriod === "30d" ? 1 : 2}
                              h="full"
                              flex="1"
                              minW={0}
                            >
                              <Box
                                title={`${day.date.toLocaleDateString("pt-BR")}: ${formatCurrencyFromCents(day.amount)}`}
                                w="full"
                                maxW="34px"
                                h={`${barHeight}px`}
                                flexShrink={0}
                                borderRadius="md"
                                bg={day.amount > 0 ? "brand.500" : "gray.100"}
                              />
                              <Text
                                fontSize="xs"
                                color="gray.500"
                                textTransform="capitalize"
                                whiteSpace="nowrap"
                                h="4"
                                flexShrink={0}
                              >
                                {day.label}
                              </Text>
                            </Flex>
                          );
                        })}
                      </Flex>
                    </Box>
                  </GridItem>

                  <GridItem order={{ base: 1, xl: 2 }}>
                    <Box
                      bg="white"
                      border="1px solid"
                      borderColor="gray.100"
                      borderRadius="xl"
                      p={{ base: 4, md: 5 }}
                      h="full"
                    >
                      <Flex justify="space-between" align="center" mb={3}>
                        <Box>
                          <Text fontSize="lg" fontWeight="bold">
                            Pedidos recentes
                          </Text>
                        </Box>
                        <Badge colorScheme="brand" borderRadius="full" px={2.5}>
                          {dashboard.recentSales.length}
                        </Badge>
                      </Flex>
                      {dashboard.recentSales.length ? (
                        <Stack
                          spacing={0}
                          divider={<Divider borderColor="gray.100" />}
                        >
                          {dashboard.recentSales.map((sale) => (
                            <Flex
                              key={sale.id}
                              as="button"
                              type="button"
                              w="full"
                              py={3}
                              gap={3}
                              align="center"
                              justify="space-between"
                              textAlign="left"
                              onClick={() => handleViewDetails(sale)}
                              _hover={{ bg: "gray.50" }}
                            >
                              <Box minW={0}>
                                <HStack spacing={2} mb={1}>
                                  <Text fontSize="sm" fontWeight="bold">
                                    #{sale.id}
                                  </Text>
                                  <StatusBadge
                                    sale={sale}
                                    status={sale.status}
                                  />
                                </HStack>
                                <Text
                                  fontSize="xs"
                                  color="gray.500"
                                  noOfLines={1}
                                >
                                  {sale.customer?.name || "Sem cliente"} ·{" "}
                                  {formatDate(sale.saleDate)}
                                </Text>
                                {sale.customer?.id == null &&
                                  sale.customer?.email && (
                                    <Badge
                                      mt={1}
                                      colorScheme="purple"
                                      fontSize="10px"
                                    >
                                      Convidado
                                    </Badge>
                                  )}
                              </Box>
                              <Text
                                fontSize="sm"
                                fontWeight="bold"
                                whiteSpace="nowrap"
                              >
                                {formatCurrencyFromCents(
                                  getSaleAmounts(sale).totalCents,
                                )}
                              </Text>
                            </Flex>
                          ))}
                        </Stack>
                      ) : (
                        <Text
                          py={6}
                          fontSize="sm"
                          color="gray.500"
                          textAlign="center"
                        >
                          Os pedidos recebidos aparecerão aqui.
                        </Text>
                      )}
                      <Button
                        as={RouterLink}
                        to="/dashboard/sales"
                        size="sm"
                        variant="outline"
                        w="full"
                        mt={3}
                      >
                        Ver todas as vendas
                      </Button>
                    </Box>
                  </GridItem>
                </Grid>
                <TopProductsPanel
                  products={dashboard.topProducts}
                  periodLabel={dashboard.periodLabel}
                />
              </>
            )}

            {view === "sales" && (
              <Box
                id="all-sales"
                bg="white"
                border="1px solid"
                borderColor="gray.100"
                borderRadius="md"
                overflow="hidden"
              >
                <Flex
                  p={{ base: 3, md: 4 }}
                  gap={3}
                  direction={{ base: "column", lg: "row" }}
                  justify="space-between"
                >
                  <Box position="relative" flex="1">
                    <Icon
                      as={FiSearch}
                      color="gray.400"
                      position="absolute"
                      left={3}
                      top="50%"
                      transform="translateY(-50%)"
                    />
                    <Input
                      pl={10}
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setSalesPage(0);
                      }}
                      placeholder="Buscar por pedido, cliente, email, telefone ou CPF"
                    />
                  </Box>
                  <Select
                    aria-label="Filtrar pedidos por status"
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value);
                      setSalesPage(0);
                    }}
                    maxW={{ base: "full", lg: "285px" }}
                  >
                    <option value="TODOS">Todos os status</option>
                    <option value="PENDENTE">Pendente</option>
                    <option value="APROVADO">Pago</option>
                    <option value="PREPARANDO">Em separação</option>
                    <option value="ENVIADO">Aguardando confirmação</option>
                    <option value="ENTREGUE">Entregue</option>
                    <option value="CANCELANDO">Cancelando</option>
                    <option value="CANCELADO">Cancelado</option>
                    <option value="CANCELADOS">Cancelados e recusados</option>
                    <option value="RECUSADO">Recusado</option>
                  </Select>
                </Flex>

                {loading ? (
                  <Spinner aria-label="Carregando vendas" />
                ) : totalSales === 0 ? (
                  <Box p={10} textAlign="center">
                    <Icon as={FiShoppingBag} boxSize={10} color="gray.300" />
                    <Text mt={3} fontWeight="semibold">
                      Nenhuma venda encontrada
                    </Text>
                    <Text color="gray.500">
                      Ajuste a busca ou o filtro para ver outros pedidos.
                    </Text>
                  </Box>
                ) : (
                  <>
                    <SimpleGrid
                      display={{ base: "grid", md: "none" }}
                      columns={{ base: 1, sm: 2 }}
                      spacing={2}
                      p={{ base: 2, sm: 3 }}
                    >
                      {visibleSales.map((sale) => (
                        <Box
                          key={sale.id}
                          border="1px solid"
                          borderColor="gray.200"
                          borderRadius="lg"
                          p={3}
                          minW={0}
                        >
                          <Grid
                            templateColumns="1fr auto"
                            gap={2}
                            alignItems="start"
                          >
                            <Box minW={0} gridColumn="1 / -1">
                              <Text fontWeight="bold" noOfLines={1}>
                                Pedido #{sale.id}
                              </Text>
                              <Text fontSize="xs" color="gray.500">
                                {formatDate(sale.saleDate)}
                              </Text>
                            </Box>
                            <Box minW={0}>
                              <Text fontSize="xs" color="gray.500">
                                Cliente
                              </Text>
                              <HStack spacing={2} minW={0}>
                                <Text
                                  fontSize="sm"
                                  fontWeight="semibold"
                                  noOfLines={1}
                                >
                                  {sale.customer?.name || "Sem cliente"}
                                </Text>
                                {sale.customer?.id == null &&
                                  sale.customer?.email && (
                                    <Badge
                                      flexShrink={0}
                                      colorScheme="purple"
                                      fontSize="10px"
                                    >
                                      Convidado
                                    </Badge>
                                  )}
                              </HStack>
                            </Box>
                            <Box textAlign="right">
                              <Text fontSize="xs" color="gray.500">
                                Total
                              </Text>
                              <Text
                                fontSize="sm"
                                fontWeight="bold"
                                whiteSpace="nowrap"
                              >
                                {formatCurrencyFromCents(
                                  getSaleAmounts(sale).totalCents,
                                )}
                              </Text>
                            </Box>
                            <Stack
                              gridColumn="1 / -1"
                              align="stretch"
                              spacing={2}
                            >
                              <HStack wrap="wrap">
                                <StatusBadge sale={sale} status={sale.status} />
                                <Text fontSize="xs" color="gray.600">
                                  {fulfillment(sale).name}
                                </Text>
                              </HStack>
                              {normalizeStatus(sale.status) === "ENVIADO" && (
                                <Text fontSize="sm" color="gray.600">
                                  Aguardando confirmação do comprador
                                </Text>
                              )}
                              <Button
                                variant="outline"
                                colorScheme="brand"
                                minH="44px"
                                onClick={() => handleViewDetails(sale)}
                              >
                                {getOrderAction(sale).nextStatus
                                  ? "Ver e atualizar pedido"
                                  : "Ver detalhes"}
                              </Button>
                            </Stack>
                          </Grid>
                        </Box>
                      ))}
                    </SimpleGrid>

                    <TableContainer display={{ base: "none", md: "block" }}>
                      <Table variant="simple">
                        <Thead bg="gray.50">
                          <Tr>
                            <Th>Pedido</Th>
                            <Th>Cliente</Th>
                            <Th>Status</Th>
                            <Th>Entrega</Th>
                            <Th isNumeric>Valor</Th>
                            <Th textAlign="right">Detalhes</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {visibleSales.map((sale) => {
                            const items = getSaleItems(sale);
                            const itemCount = items.reduce(
                              (total, item) =>
                                total + Number(item.quantity || 0),
                              0,
                            );

                            return (
                              <Tr key={sale.id} _hover={{ bg: "gray.50" }}>
                                <Td>
                                  <Text fontWeight="bold">#{sale.id}</Text>
                                  <Text fontSize="sm" color="gray.500">
                                    {formatDate(sale.saleDate)}
                                  </Text>
                                </Td>
                                <Td maxW="260px">
                                  <Text fontWeight="semibold" noOfLines={1}>
                                    {sale.customer?.name || "Sem cliente"}
                                    {sale.customer?.id == null &&
                                      sale.customer?.email && (
                                        <Badge
                                          ml={2}
                                          colorScheme="purple"
                                          fontSize="10px"
                                        >
                                          Convidado
                                        </Badge>
                                      )}
                                  </Text>
                                  <Text
                                    fontSize="sm"
                                    color="gray.500"
                                    noOfLines={1}
                                  >
                                    {sale.customer?.email || "Sem email"}
                                  </Text>
                                </Td>
                                <Td>
                                  <StatusBadge
                                    sale={sale}
                                    status={sale.status}
                                  />
                                </Td>
                                <Td>
                                  <HStack spacing={2} color="gray.700">
                                    <Icon
                                      as={
                                        fulfillment(sale).name === "Retirada"
                                          ? FiPackage
                                          : FiTruck
                                      }
                                    />
                                    <Text>{fulfillment(sale).name}</Text>
                                  </HStack>
                                  <Text fontSize="sm" color="gray.500">
                                    {itemCount}{" "}
                                    {itemCount === 1 ? "item" : "itens"}
                                  </Text>
                                </Td>
                                <Td isNumeric fontWeight="bold">
                                  {formatCurrencyFromCents(
                                    getSaleAmounts(sale).totalCents,
                                  )}
                                </Td>
                                <Td textAlign="right">
                                  <Tooltip label="Ver detalhes do pedido">
                                    <IconButton
                                      aria-label="Ver detalhes do pedido"
                                      icon={<FiEye />}
                                      colorScheme="brand"
                                      variant="solid"
                                      onClick={() => handleViewDetails(sale)}
                                    />
                                  </Tooltip>
                                </Td>
                              </Tr>
                            );
                          })}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  </>
                )}
                {!loading && totalSales > 0 && (
                  <Flex
                    px={4}
                    py={3}
                    borderTop="1px solid"
                    borderColor="gray.100"
                    justify="space-between"
                    flexDirection={{ base: "column", md: "row" }}
                    align="center"
                    gap={3}
                  >
                    <Text fontSize="sm" color="gray.600">
                      Exibindo {salesPage * salesPageSize + 1} –
                      {Math.min((salesPage + 1) * salesPageSize, totalSales)} de{" "}
                      {totalSales} vendas
                    </Text>
                    <HStack>
                      <Button
                        size="sm"
                        variant="outline"
                        isDisabled={salesPage === 0}
                        onClick={() => setSalesPage((page) => page - 1)}
                      >
                        Anterior
                      </Button>
                      <Text
                        fontSize="sm"
                        color="gray.600"
                        minW="90px"
                        textAlign="center"
                      >
                        Página {salesPage + 1} de {salesPageCount}
                      </Text>
                      <Button
                        size="sm"
                        variant="outline"
                        isDisabled={salesPage >= salesPageCount - 1}
                        onClick={() => setSalesPage((page) => page + 1)}
                      >
                        Próxima
                      </Button>
                    </HStack>
                  </Flex>
                )}
              </Box>
            )}
          </Stack>
        )}
      </Box>

      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        placement="right"
        size={saleDetailsDrawerSize || "xl"}
      >
        <DrawerOverlay />
        <DrawerContent>
          <DrawerHeader>
            <Flex
              direction={{ base: "column", md: "row" }}
              gap={3}
              justify="space-between"
              align={{ base: "flex-start", md: "center" }}
              pr={8}
            >
              <Box>
                <Text fontSize="xl">Pedido #{selectedSale?.id}</Text>
                <Text fontSize="sm" color="gray.500" fontWeight="normal">
                  {formatDate(selectedSale?.saleDate)}
                </Text>
              </Box>
              <Flex align="center" wrap="wrap" gap={2}>
                <StatusBadge
                  sale={selectedSale}
                  status={selectedSale?.status}
                />
                <CancelOrder
                  key={selectedSale?.id}
                  sale={selectedSale}
                  disabled={
                    updatingStatus ||
                    generatingLabel ||
                    printingLabel ||
                    refreshingTracking
                  }
                  amount={formatCurrencyFromCents(selectedAmounts.totalCents)}
                  onChange={(updated) => {
                    setSelectedSale((current) =>
                      current?.id === updated.id ? updated : current,
                    );
                    fetchSales();
                  }}
                />
              </Flex>
            </Flex>
          </DrawerHeader>
          <DrawerCloseButton />
          <DrawerBody>
            {selectedSale ? (
              <Stack spacing={5}>
                {selectedSale.cancellationRefund ? (
                  <CancellationSummary sale={selectedSale} />
                ) : (
                  <OrderOperationPanel
                    sale={selectedSale}
                    action={selectedAction}
                    isLoading={updatingStatus}
                    onChangeStatus={handleRequestStatusChange}
                    isGeneratingLabel={generatingLabel}
                    onGenerateLabel={() => setIsGenerateLabelDrawerOpen(true)}
                    isPrintingLabel={printingLabel}
                    onPrintLabel={printLabel}
                    isRefreshingTracking={refreshingTracking}
                    onRefreshTracking={refreshTracking}
                    onSaveTracking={saveExternalTracking}
                  />
                )}
                {selectedStatus === "ENVIADO" && supportsTracking ? (
                  <TrackingPanel
                    sale={selectedSale}
                    onSaveTracking={saveExternalTracking}
                  />
                ) : null}

                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                  <InfoPanel title="Cliente" icon={FiUser}>
                    <HStack spacing={2}>
                      <Text fontWeight="semibold">
                        {selectedSale.customer?.name || "Sem cliente"}
                      </Text>
                      {selectedSale.customer?.id == null &&
                        selectedSale.customer?.email && (
                          <Badge colorScheme="purple" fontSize="10px">
                            Convidado
                          </Badge>
                        )}
                    </HStack>
                    <Text color="gray.600">
                      {selectedSale.customer?.email || "Sem email"}
                    </Text>
                    <Text color="gray.600">
                      {selectedSale.customer?.phone || "Sem telefone"}
                    </Text>
                    <Text color="gray.600">
                      {selectedSale.customer?.cpf || "Sem CPF"}
                    </Text>
                  </InfoPanel>

                  <InfoPanel title="Entrega" icon={FiTruck}>
                    <Text fontWeight="semibold">
                      {fulfillment(selectedSale).name}
                    </Text>
                    {selectedSale.shippingMethod?.startsWith("melhor_envio:") &&
                      selectedSale.shippingQuote && (
                        <Text color="gray.600">
                          {(() => {
                            try {
                              const quote = JSON.parse(
                                selectedSale.shippingQuote,
                              );
                              return `${quote.label || "Transportadora"}${quote.description ? ` · ${quote.description}` : ""}`;
                            } catch {
                              return "Cotação do Melhor Envio";
                            }
                          })()}
                        </Text>
                      )}
                    <Text color="gray.600">
                      Frete:{" "}
                      {selectedSale.shipment
                        ? selectedAmounts.shippingCents > 0
                          ? formatCurrencyFromCents(
                              selectedAmounts.shippingCents,
                            )
                          : "Grátis"
                        : "Grátis na retirada"}
                    </Text>
                    {selectedAddress ? (
                      <Text color="gray.600">
                        {selectedAddress.street}, {selectedAddress.number} -{" "}
                        {selectedAddress.district}, {selectedAddress.city}/
                        {selectedAddress.state || "--"},{" "}
                        {selectedSale.shippingZip}
                      </Text>
                    ) : (
                      <Text color="gray.600">Sem endereço cadastrado</Text>
                    )}
                  </InfoPanel>

                  <InfoPanel title="Pagamento" icon={FiCheckCircle}>
                    <Text fontWeight="semibold">
                      {formatCurrencyFromCents(selectedAmounts.totalCents)}
                    </Text>
                    <Text color="gray.600">
                      {selectedSale.paymentMethod === "MERCADO_PAGO"
                        ? "Mercado Pago"
                        : selectedSale.paymentMethod || "Método não informado"}
                    </Text>
                  </InfoPanel>
                </SimpleGrid>

                <Box
                  border="1px solid"
                  borderColor="gray.100"
                  borderRadius="md"
                  overflow="hidden"
                >
                  <Flex
                    justify="space-between"
                    align="center"
                    p={4}
                    bg="gray.50"
                  >
                    <Text fontWeight="bold">Itens do pedido</Text>
                    <Text color="gray.500" fontSize="sm">
                      {selectedItems.length}{" "}
                      {selectedItems.length === 1 ? "produto" : "produtos"}
                    </Text>
                  </Flex>
                  <Divider />

                  {selectedItems.length === 0 ? (
                    <Box p={6} color="gray.600">
                      Os produtos dessa compra foram excluídos do catálogo da
                      loja.
                    </Box>
                  ) : (
                    <Stack spacing={0} divider={<Divider />}>
                      {selectedItems.map((item, index) => {
                        const paidPrice = parsePriceToCents(item.price);
                        const originalPrice = parsePriceToCents(
                          item.product?.price,
                        );
                        const showOriginalPrice =
                          paidPrice !== null &&
                          originalPrice !== null &&
                          originalPrice > paidPrice;

                        return (
                          <Flex
                            key={index}
                            gap={4}
                            p={4}
                            align={{ base: "flex-start", md: "center" }}
                            direction={{ base: "column", sm: "row" }}
                          >
                            <ProductImage
                              w="88px"
                              h="88px"
                              borderRadius="md"
                              objectFit="cover"
                              src={productsPictureUrl(item.product.id)}
                              alt={item.product.name}
                              fallback={
                                <Box
                                  w="88px"
                                  h="88px"
                                  borderRadius="md"
                                  bg="gray.100"
                                />
                              }
                            />
                            <Grid
                              flex="1"
                              gap={2}
                              templateColumns={{
                                base: "1fr",
                                md: "minmax(0, 1fr) auto",
                              }}
                              w="full"
                            >
                              <Box minW={0}>
                                <Text fontWeight="bold" noOfLines={2}>
                                  {item.product.name}
                                </Text>
                                {item.variation && (
                                  <Text color="gray.500" fontSize="sm">
                                    Opção: {item.variation}
                                  </Text>
                                )}
                                <HStack mt={1} color="gray.500" fontSize="sm">
                                  <Text>Quantidade: {item.quantity}</Text>
                                  <FiX />
                                  {showOriginalPrice && (
                                    <Text
                                      color="red.500"
                                      textDecoration="line-through"
                                    >
                                      {formatCurrencyFromCents(originalPrice)}
                                    </Text>
                                  )}
                                  <Text color="gray.900" fontWeight="semibold">
                                    {formatCurrencyFromCents(paidPrice || 0)}
                                  </Text>
                                </HStack>
                              </Box>
                              <Box textAlign={{ base: "left", md: "right" }}>
                                <Text color="gray.500" fontSize="sm">
                                  Subtotal
                                </Text>
                                <Text fontWeight="bold">
                                  {formatCurrencyFromCents(
                                    (paidPrice || 0) *
                                      Number(item.quantity || 0),
                                  )}
                                </Text>
                              </Box>
                            </Grid>
                          </Flex>
                        );
                      })}
                    </Stack>
                  )}
                </Box>
              </Stack>
            ) : (
              <Text>Nenhum detalhe disponível.</Text>
            )}
          </DrawerBody>
          <DrawerFooter gap={3} flexWrap="wrap">
            <Button variant="ghost" onClick={onClose}>
              Fechar
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Drawer
        isOpen={isStatusDrawerOpen}
        onClose={() => {
          if (updatingStatus) return;

          setIsStatusDrawerOpen(false);
          setPendingStatus(null);
        }}
        placement="right"
        size={saleDetailsDrawerSize || "xl"}
      >
        <DrawerOverlay zIndex={1400} />

        <DrawerContent zIndex={1401}>
          <DrawerCloseButton isDisabled={updatingStatus} />

          <DrawerHeader borderBottomWidth="1px" borderColor="gray.100" pb={4}>
            <Flex align="center" gap={3} pr={8}>
              <Flex
                align="center"
                justify="center"
                boxSize="44px"
                borderRadius="xl"
                bg="brand.50"
                color="brand.600"
              >
                <Icon as={FiPackage} boxSize={5} />
              </Flex>
              <Box>
                <Text fontSize="lg" fontWeight="700">
                  {statusTransitionCopy[pendingStatus]?.title ||
                    "Confirmar atualização do pedido"}
                </Text>
                <Text fontSize="sm" color="gray.500" fontWeight="normal">
                  Pedido #{selectedSale?.id}
                </Text>
              </Box>
            </Flex>
          </DrawerHeader>

          <DrawerBody>
            <Stack spacing={4}>
              <Text color="gray.600" lineHeight="1.6">
                {statusTransitionCopy[pendingStatus]?.description ||
                  "Revise a alteração antes de confirmar."}
              </Text>

              {pendingStatus === "ENVIADO" &&
              selectedSale?.shippingMethod?.startsWith("melhor_envio:") &&
              !selectedSale?.melhorEnvioShipmentId ? (
                <Box
                  p={4}
                  borderWidth="1px"
                  borderColor="orange.200"
                  borderRadius="xl"
                  bg="orange.50"
                  color="orange.900"
                >
                  <Text fontWeight="700" mb={1}>
                    Atenção antes de marcar como enviado
                  </Text>
                  <Text fontSize="sm">
                    Ainda não há etiqueta gerada pela Kizi. Se o pacote continua
                    na loja, volte e escolha Gerar etiqueta. Se já fez a
                    postagem por fora, informe o código de rastreio abaixo.
                  </Text>
                </Box>
              ) : null}

              {pendingStatus === "ENVIADO" && supportsTracking ? (
                <FormControl>
                  <FormLabel>Código de rastreio (opcional)</FormLabel>
                  <Input
                    value={externalTrackingCode}
                    onChange={(event) =>
                      setExternalTrackingCode(event.target.value)
                    }
                    placeholder="Informe se a etiqueta foi gerada fora da Kizi"
                  />
                  <Text mt={1} fontSize="xs" color="gray.500">
                    Você poderá preencher ou atualizar este código depois.
                  </Text>
                </FormControl>
              ) : null}

              <Box
                p={{ base: 4, md: 5 }}
                borderWidth="1px"
                borderColor="gray.200"
                borderRadius="xl"
                bg="gray.50"
              >
                <Text
                  fontSize="xs"
                  fontWeight="700"
                  color="gray.500"
                  textTransform="uppercase"
                  letterSpacing="wide"
                  mb={3}
                >
                  Alteração do pedido
                </Text>
                <Stack
                  direction={{ base: "column", sm: "row" }}
                  align="stretch"
                  spacing={3}
                >
                  <Box
                    flex="1"
                    bg="white"
                    borderWidth="1px"
                    borderColor="gray.200"
                    borderRadius="lg"
                    p={3}
                  >
                    <Text fontSize="xs" color="gray.500" mb={2}>
                      Status atual
                    </Text>
                    <StatusBadge
                      sale={selectedSale}
                      status={selectedSale?.status}
                    />
                  </Box>
                  <Flex
                    align="center"
                    justify="center"
                    color="gray.400"
                    fontSize="lg"
                    transform={{ base: "rotate(90deg)", sm: "none" }}
                  >
                    →
                  </Flex>
                  <Box
                    flex="1"
                    bg="white"
                    borderWidth="1px"
                    borderColor="brand.200"
                    borderRadius="lg"
                    p={3}
                  >
                    <Text fontSize="xs" color="gray.500" mb={2}>
                      Novo status
                    </Text>
                    <StatusBadge sale={selectedSale} status={pendingStatus} />
                  </Box>
                </Stack>
              </Box>

              <Text fontSize="sm" color="gray.500" lineHeight="1.5">
                Essa alteração ficará visível para a loja e para o cliente no
                histórico do pedido.
              </Text>
            </Stack>
          </DrawerBody>

          <DrawerFooter
            gap={3}
            flexDirection={{ base: "column-reverse", sm: "row" }}
            w="full"
          >
            <Button
              w="full"
              variant="ghost"
              onClick={() => {
                setIsStatusDrawerOpen(false);
                setPendingStatus(null);
              }}
              isDisabled={updatingStatus}
            >
              Cancelar
            </Button>

            <Button
              colorScheme="brand"
              w="full"
              isLoading={updatingStatus}
              isDisabled={!pendingStatus}
              onClick={async () => {
                if (
                  !pendingStatus ||
                  pendingStatus !== selectedAction.nextStatus ||
                  updatingStatus
                )
                  return;
                const updated = await changeStatus(
                  selectedSale.id,
                  pendingStatus,
                  supportsTracking && pendingStatus === "ENVIADO"
                    ? externalTrackingCode
                    : "",
                );
                if (updated) {
                  setIsStatusDrawerOpen(false);
                  setPendingStatus(null);
                }
              }}
            >
              Confirmar alteração
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Drawer
        isOpen={isGenerateLabelDrawerOpen}
        onClose={() => {
          if (!generatingLabel) {
            setIsGenerateLabelDrawerOpen(false);
          }
        }}
        placement="right"
        size={saleDetailsDrawerSize || "xl"}
      >
        <DrawerOverlay />

        <DrawerContent>
          <DrawerCloseButton isDisabled={generatingLabel} />

          <DrawerHeader>
            <Flex align="center" gap={3} pr={8}>
              <Flex
                align="center"
                justify="center"
                boxSize="44px"
                borderRadius="lg"
                bg="blue.50"
                color="blue.600"
              >
                <FiPackage size={22} />
              </Flex>

              <Box>
                <Text fontSize="lg">Gerar etiqueta de envio</Text>
                <Text fontSize="sm" color="gray.500" fontWeight="normal">
                  Pedido #{selectedSale?.id}
                </Text>
              </Box>
            </Flex>
          </DrawerHeader>

          <DrawerBody>
            <Stack spacing={5}>
              <Text color="gray.600">
                Você está prestes a comprar o frete e gerar a etiqueta deste
                pedido. Confira os dados antes de continuar.
              </Text>

              <Box
                border="1px solid"
                borderColor="gray.200"
                borderRadius="lg"
                p={4}
              >
                <FormControl
                  display="flex"
                  alignItems="center"
                  justifyContent="space-between"
                >
                  <Box pr={4}>
                    <FormLabel mb={1} fontWeight="semibold">
                      Usar nota fiscal na etiqueta
                    </FormLabel>
                    <Text fontSize="sm" color="gray.600">
                      Ative somente se este pedido tiver NF-e. Para envio sem
                      nota, deixe desligado.
                    </Text>
                  </Box>
                  <Switch
                    isChecked={useInvoice}
                    onChange={(event) => setUseInvoice(event.target.checked)}
                    colorScheme="blue"
                  />
                </FormControl>
                {useInvoice ? (
                  <FormControl mt={4} isRequired>
                    <FormLabel>Chave de acesso da NF-e</FormLabel>
                    <Input
                      value={invoiceKey}
                      onChange={(event) =>
                        setInvoiceKey(
                          event.target.value.replace(/\D/g, "").slice(0, 44),
                        )
                      }
                      placeholder="44 dígitos"
                      inputMode="numeric"
                      maxLength={44}
                    />
                    <Text mt={1} fontSize="xs" color="gray.500">
                      A chave precisa ter 44 dígitos.
                    </Text>
                  </FormControl>
                ) : null}
              </Box>

              <Box
                border="1px solid"
                borderColor="gray.200"
                borderRadius="lg"
                p={4}
              >
                <Text fontWeight="semibold" mb={3}>
                  O que acontece ao continuar?
                </Text>

                <Stack spacing={4}>
                  <HStack align="start" spacing={3}>
                    <Flex
                      boxSize="36px"
                      flexShrink={0}
                      align="center"
                      justify="center"
                      bg="blue.50"
                      color="blue.600"
                      borderRadius="md"
                    >
                      <FiFileText size={18} />
                    </Flex>

                    <Box>
                      <Text fontWeight="medium">Geração da etiqueta</Text>
                      <Text fontSize="sm" color="gray.600">
                        O frete será comprado
                        <Text
                          as="span"
                          fontSize="sm"
                          color="orange.700"
                          display="block"
                          mt={1}
                        >
                          A cobrança será feita pela conta do Melhor Envio
                          conectada à loja, conforme o valor do frete.
                        </Text>
                      </Text>
                    </Box>
                  </HStack>

                  <HStack align="start" spacing={3}>
                    <Flex
                      boxSize="36px"
                      flexShrink={0}
                      align="center"
                      justify="center"
                      bg="blue.50"
                      color="blue.600"
                      borderRadius="md"
                    >
                      <FiPrinter size={18} />
                    </Flex>

                    <Box>
                      <Text fontWeight="medium">Próximo passo</Text>
                      <Text fontSize="sm" color="gray.600">
                        A etiqueta ficará disponível para impressão após a
                        confirmação do Melhor Envio.
                      </Text>
                    </Box>
                  </HStack>
                </Stack>
              </Box>

              <Box
                p={3}
                bg="orange.50"
                borderRadius="md"
                border="1px solid"
                borderColor="orange.100"
              >
                <HStack align="start" spacing={2}>
                  <Box color="orange.600" pt={0.5}>
                    <FiAlertCircle size={18} />
                  </Box>

                  <Box>
                    <Text fontWeight="semibold" color="orange.800">
                      Importante
                    </Text>
                    <Text fontSize="sm" color="orange.800">
                      A compra do frete não despacha o pacote automaticamente.
                      Depois, embale o pedido e entregue-o no ponto ou
                      transportadora indicados pelo Melhor Envio.
                    </Text>
                  </Box>
                </HStack>
              </Box>

              <Text fontSize="sm" color="gray.500">
                Ao confirmar, o frete poderá ser cobrado imediatamente. Deseja
                continuar?
              </Text>
            </Stack>
          </DrawerBody>

          <DrawerFooter
            gap={3}
            flexDirection={{ base: "column-reverse", sm: "row" }}
            w="full"
          >
            <Button
              variant="ghost"
              width="full"
              onClick={() => setIsGenerateLabelDrawerOpen(false)}
              isDisabled={generatingLabel}
            >
              Cancelar
            </Button>

            <Button
              colorScheme="brand"
              width="full"
              leftIcon={<FiPackage />}
              isLoading={generatingLabel}
              loadingText="Gerando etiqueta..."
              onClick={async () => {
                try {
                  if (
                    useInvoice &&
                    invoiceKey.replace(/\D/g, "").length !== 44
                  ) {
                    errorNotification(
                      "Chave da NF-e inválida",
                      "Informe a chave completa com 44 dígitos para continuar.",
                    );
                    return;
                  }
                  await generateLabel(
                    selectedSale.id,
                    useInvoice ? invoiceKey : "",
                  );
                  setIsGenerateLabelDrawerOpen(false);
                } catch (error) {
                  console.error("Erro ao gerar etiqueta:", error);
                }
              }}
            >
              Confirmar e gerar
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </SidebarWithHeader>
  );
};

const SetupChecklist = ({ setupData }) => {
  const { store, profile, productsCount } = setupData;
  const steps = [
    {
      label: "Cadastre seu primeiro produto",
      description: "Separe uma foto e informe o nome, o preço e o estoque.",
      done: productsCount > 0,
      href: "/dashboard/products",
    },
    {
      label: "Informe o WhatsApp da loja",
      description: "Escolha o número em que você atende seus clientes.",
      done: Boolean(store.whatsapp),
      href: "/dashboard/profile",
    },
    {
      label: "Escolha como o cliente recebe o pedido",
      description: "Configure a retirada na loja ou uma forma de entrega.",
      done:
        (store.pickupEnabled &&
          Boolean(store.pickupAddress?.zip && store.pickupAddress?.street)) ||
        (store.localDeliveryEnabled && Boolean(store.shippingOriginZip)) ||
        Boolean(store.melhorEnvioConfigured),
      href: "/dashboard/shipping",
    },
    ...(store.plan === "COMPLETE"
      ? [
          {
            label: "Conecte sua conta para receber pagamentos",
            description:
              "Use a conta do Mercado Pago que vai receber pelas vendas.",
            done: Boolean(store.mercadoPagoConfigured),
            href: "/dashboard/payments",
          },
        ]
      : []),
    {
      label: "Confira os dados do responsável",
      description: "Complete seu nome, e-mail, telefone e CPF no perfil.",
      done: Boolean(
        profile?.name && profile.email && profile.phone && profile.cpf,
      ),
      href: "/dashboard/profile",
    },
  ];
  const pending = steps.filter((step) => !step.done);
  const completed = steps.length - pending.length;
  const [next] = pending;
  const url = getStorefrontUrl(store.domain);
  const [copyFailed, setCopyFailed] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyFailed(false);
      successNotification("Link copiado", "Cole na conversa com seu cliente.");
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <Box bg="white" borderWidth="1px" borderRadius="xl" p={{ base: 4, md: 6 }}>
      {next && (
        <>
          <Flex align="center" justify="space-between" gap={3}>
            <Text fontWeight="bold">Prepare sua loja</Text>
            <Text fontSize="sm">
              {completed} de {steps.length} etapas
            </Text>
          </Flex>
          <Progress
            aria-label="Progresso da configuração"
            mt={3}
            value={(completed / steps.length) * 100}
            colorScheme="brand"
            borderRadius="full"
            h="6px"
          />
          <Box my={4} bg="gray.50" p={4} borderRadius="lg">
            <Text color="gray.600" mb={3}>
              {next.description}
            </Text>
            <Button
              as={RouterLink}
              to={next.href}
              colorScheme="brand"
              whiteSpace="normal"
              height="auto"
              py={3}
            >
              {next.label}
            </Button>
          </Box>
          <details>
            <summary style={{ cursor: "pointer" }}>Ver todas as etapas</summary>
            {steps.map((step) => (
              <Flex
                key={step.label}
                as={RouterLink}
                to={step.href}
                py={3}
                gap={3}
                align="center"
                borderBottomWidth="1px"
                _hover={{ textDecoration: "underline" }}
              >
                <Text fontSize="sm" flex={1}>
                  {step.label}
                </Text>
                <Text
                  fontSize="xs"
                  color={step.done ? "green.700" : "gray.600"}
                >
                  {step.done ? "Concluído" : "Fazer agora"}
                </Text>
              </Flex>
            ))}
          </details>
        </>
      )}
      {url && (
        <Flex mt={next ? 4 : 0} gap={3} align="center" wrap="wrap">
          <Box flex="1 1 200px" minW={0}>
            <Text fontWeight="bold">Sua vitrine</Text>
            <Text
              as="a"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              textDecoration="underline"
              overflowWrap="anywhere"
              fontSize="sm"
            >
              {url}
            </Text>
            {copyFailed && (
              <Text role="status" fontSize="sm">
                Selecione o link acima e copie manualmente.
              </Text>
            )}
          </Box>
          <Button onClick={copyLink} variant="outline">
            Copiar link
          </Button>
          {productsCount > 0 && (
            <Button
              as="a"
              href={`https://wa.me/?text=${encodeURIComponent("Conheça minha loja! " + url)}`}
              target="_blank"
              rel="noopener noreferrer"
              colorScheme="green"
            >
              Enviar pelo WhatsApp
            </Button>
          )}
        </Flex>
      )}
    </Box>
  );
};

const OrderOperationPanel = ({
  sale,
  action,
  isLoading,
  onChangeStatus,
  isGeneratingLabel,
  onGenerateLabel,
  isPrintingLabel,
  onPrintLabel,
  isRefreshingTracking,
  onRefreshTracking,
  onSaveTracking,
}) => {
  const usesMelhorEnvio = sale.shippingMethod?.startsWith("melhor_envio:");
  return (
    <Box
      border="1px solid"
      borderColor="gray.100"
      borderRadius="md"
      bg="gray.50"
      p={{ base: 4, md: 5 }}
    >
      <Flex
        direction={{ base: "column", lg: "row" }}
        gap={3}
        justify="space-between"
        align={{ base: "stretch", lg: "center" }}
      >
        <HStack spacing={3} align="center">
          <Flex
            w={11}
            h={11}
            borderRadius="full"
            align="center"
            justify="center"
            bg={`${action.colorScheme}.100`}
            color={`${action.colorScheme}.700`}
            flexShrink={0}
          >
            <Icon as={getStatusConfig(sale.status).icon} boxSize={5} />
          </Flex>
          <Box>
            <Text color="gray.500" fontSize="xs" fontWeight="bold">
              {action.nextStatus ? "Próxima tarefa" : "Situação do pedido"}
            </Text>
            <Text fontWeight="bold" fontSize="xl" lineHeight="short">
              {action.title}
            </Text>
            <Text color="gray.600" fontSize="sm">
              {action.description}
            </Text>
          </Box>
        </HStack>

        <Flex gap={2} direction={{ base: "column", sm: "row" }}>
          {normalizeStatus(sale.status) === "PREPARANDO" &&
          usesMelhorEnvio &&
          !sale.melhorEnvioShipmentId ? (
            <Button
              colorScheme="orange"
              isLoading={isGeneratingLabel}
              onClick={() => onGenerateLabel(sale.id)}
            >
              Gerar etiqueta
            </Button>
          ) : null}
          {normalizeStatus(sale.status) === "PREPARANDO" &&
          sale.melhorEnvioShipmentId ? (
            <Button
              colorScheme="gray"
              isLoading={isPrintingLabel}
              onClick={() => onPrintLabel(sale.id)}
            >
              Imprimir etiqueta
            </Button>
          ) : null}
          {action.nextStatus ? (
            <Button
              colorScheme={action.colorScheme}
              isLoading={isLoading}
              onClick={() => onChangeStatus(sale.id, action.nextStatus)}
            >
              {action.buttonLabel}
            </Button>
          ) : null}
          {normalizeStatus(sale.status) === "ENVIADO" &&
          sale.melhorEnvioShipmentId ? (
            <Button
              colorScheme="orange"
              isLoading={isRefreshingTracking}
              onClick={() => onRefreshTracking(sale.id)}
            >
              Atualizar rastreio
            </Button>
          ) : null}
        </Flex>
      </Flex>
    </Box>
  );
};

const TrackingPanel = ({ sale, onSaveTracking }) => {
  const savedCode =
    sale.externalTrackingCode || sale.melhorEnvioTrackingCode || "";
  const [code, setCode] = useState(savedCode);
  const [saving, setSaving] = useState(false);
  useEffect(() => setCode(savedCode), [sale.id, savedCode]);

  return (
    <Box
      borderWidth="1px"
      borderColor="gray.200"
      borderRadius="xl"
      bg="white"
      p={4}
    >
      <FormControl>
        <FormLabel>Código de rastreio</FormLabel>
        <Text fontSize="sm" color="gray.600" mb={3}>
          {sale.melhorEnvioShipmentId
            ? "Use Atualizar rastreio para consultar o Melhor Envio."
            : "Se a transportadora forneceu um código, informe aqui para o cliente acompanhar o envio."}
        </Text>
        <Flex gap={2} direction={{ base: "column", sm: "row" }}>
          <Input
            placeholder="Ex.: AA123456789BR"
            value={code}
            isDisabled={saving}
            onChange={(event) => setCode(event.target.value)}
          />
          <Button
            variant="outline"
            flexShrink={0}
            isLoading={saving}
            isDisabled={!code.trim() || code.trim() === savedCode}
            onClick={async () => {
              setSaving(true);
              try {
                await onSaveTracking(sale.id, code);
              } finally {
                setSaving(false);
              }
            }}
          >
            Salvar código
          </Button>
        </Flex>
        {savedCode && (
          <Text mt={2} fontSize="sm" color="green.700" overflowWrap="anywhere">
            Código salvo: {savedCode}
          </Text>
        )}
      </FormControl>
    </Box>
  );
};

const OverviewMetricCard = ({ title, value, description, icon }) => (
  <Flex
    minW={0}
    gap={{ base: 2, md: 3 }}
    align="flex-start"
    border="1px solid"
    borderColor="gray.100"
    borderRadius="xl"
    bg="white"
    p={{ base: 3, md: 4 }}
    boxShadow="xs"
  >
    <Flex
      w={{ base: 8, md: 10 }}
      h={{ base: 8, md: 10 }}
      flexShrink={0}
      align="center"
      justify="center"
      borderRadius="lg"
      bg="brand.50"
      color="brand.700"
    >
      <Icon as={icon} boxSize={{ base: 4, md: 5 }} />
    </Flex>
    <Box minW={0}>
      <Text color="gray.500" fontSize={{ base: "xs", md: "sm" }} noOfLines={1}>
        {title}
      </Text>
      <Text
        mt={1}
        fontSize={{ base: "lg", md: "2xl" }}
        fontWeight="bold"
        lineHeight="short"
      >
        {value}
      </Text>
      <Text mt={1} color="gray.500" fontSize="xs" noOfLines={1}>
        {description}
      </Text>
    </Box>
  </Flex>
);

const TopProductsPanel = ({ products, periodLabel }) => {
  const maxQuantity = Math.max(
    ...products.map((product) => product.quantity),
    0,
  );

  return (
    <Box
      bg="white"
      border="1px solid"
      borderColor="gray.100"
      borderRadius="xl"
      p={{ base: 4, md: 5 }}
    >
      <Flex
        direction={{ base: "column", sm: "row" }}
        align={{ base: "stretch", sm: "center" }}
        justify="space-between"
        gap={3}
        mb={4}
      >
        <Box>
          <Text
            fontSize="xs"
            fontWeight="bold"
            color="gray.500"
            letterSpacing="0.08em"
          >
            DESEMPENHO DO CATÁLOGO
          </Text>
          <Text fontSize="lg" fontWeight="bold">
            Produtos mais vendidos
          </Text>
          <Text fontSize="sm" color="gray.500">
            {periodLabel} · pedidos confirmados
          </Text>
        </Box>
        <Button
          as={RouterLink}
          to="/dashboard/sales"
          size="sm"
          variant="outline"
          alignSelf={{ base: "stretch", sm: "auto" }}
        >
          Ver vendas
        </Button>
      </Flex>

      {products.length ? (
        <Stack spacing={0} divider={<Divider borderColor="gray.100" />}>
          {products.map((product, index) => (
            <Flex
              key={product.id}
              py={3}
              gap={4}
              align="center"
              justify="space-between"
            >
              <Flex align="center" gap={3} minW={0} flex="1">
                <Flex
                  boxSize={9}
                  flexShrink={0}
                  align="center"
                  justify="center"
                  borderRadius="lg"
                  bg="brand.50"
                  color="brand.700"
                  fontSize="sm"
                  fontWeight="bold"
                >
                  {index + 1}
                </Flex>
                <Box minW={0} flex="1">
                  <Text fontSize="sm" fontWeight="semibold" noOfLines={1}>
                    {product.name}
                  </Text>
                  <Progress
                    mt={2}
                    value={
                      maxQuantity ? (product.quantity / maxQuantity) * 100 : 0
                    }
                    colorScheme="brand"
                    borderRadius="full"
                    h="1.5"
                  />
                </Box>
              </Flex>
              <Box textAlign="right" flexShrink={0}>
                <Text fontSize="sm" fontWeight="bold">
                  {product.quantity} un.
                </Text>
                <Text fontSize="xs" color="gray.500">
                  {formatCurrencyFromCents(product.revenue)}
                </Text>
              </Box>
            </Flex>
          ))}
        </Stack>
      ) : (
        <Box py={8} textAlign="center" color="gray.500">
          <Text fontSize="sm" fontWeight="medium">
            Ainda não há vendas confirmadas neste período.
          </Text>
          <Text mt={1} fontSize="xs">
            Os produtos vendidos aparecerão aqui.
          </Text>
        </Box>
      )}
    </Box>
  );
};

const InfoPanel = ({ title, icon, children }) => (
  <Box border="1px solid" borderColor="gray.100" borderRadius="md" p={4}>
    <HStack color="gray.500" mb={3}>
      <Icon as={icon} />
      <Text fontSize="sm" fontWeight="bold" textTransform="uppercase">
        {title}
      </Text>
    </HStack>
    <Stack spacing={1} fontSize="sm">
      {children}
    </Stack>
  </Box>
);

export default SalesDashboard;
