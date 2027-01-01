import OrderSteps from "@/components/orderSteps";
import ShipmentTracking from "@/components/shipmentTracking";
import OrderReceipt, { dispatchLabel } from "@/components/orderReceipt";
import OrderCancellationRequest, {
  CancellationPending,
} from "@/components/orderCancellationRequest";
import { useRouter } from "next/router";
import React, { useCallback, useEffect, useState } from "react";
import { getSalesByCustomerEmail } from "@/lib/client";
import { getProductImageUrl } from "@/lib/productClient";
import { useAuth } from "@/components/Context/authContext";
import ProtectedRoute from "../protectedRoute";
import { formatDate, formatSimpleCurrency } from "@/lib/utils";
import {
  FiArrowLeft,
  FiChevronRight,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiPackage,
  FiShoppingBag,
  FiStar,
  FiTruck,
  FiXCircle,
} from "react-icons/fi";
import Loading from "@/components/loading";
import ProductPhoto from "@/components/productPhoto";
import { createProductReview, getMyReviewedSaleItems } from "@/lib/client";

const Sales = () => {
  const { customer } = useAuth();
  const [sales, setSales] = useState([] as any[]);
  const router = useRouter();
  const selectedOrder = sales.find(
    (sale) => String(sale.id) === router.query.pedido,
  );
  const expandedSaleId = selectedOrder?.id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewedItems, setReviewedItems] = useState<number[]>([]);
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<number, { rating: number; comment: string }>
  >({});
  const [reviewMessage, setReviewMessage] = useState<Record<number, string>>(
    {},
  );

  const [cursors, setCursors] = useState<number[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const beforeId = cursors[cursors.length - 1];

  const fetchSales = useCallback(async () => {
    if (!customer?.username) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await getSalesByCustomerEmail(
        customer.username,
        beforeId,
      );
      setSales(response.data.content);
      setHasMore(!response.data.last);

      setError("");
      try {
        const reviewResponse = await getMyReviewedSaleItems();
        setReviewedItems(reviewResponse.data || []);
      } catch {
        setReviewedItems([]);
      }
    } catch (err) {
      setSales([]);
      setHasMore(false);
      setError("Não foi possível carregar suas compras.");
    } finally {
      setLoading(false);
    }
  }, [customer?.username, beforeId]);

  function showOrder(id?: number) {
    void router.push(
      { pathname: router.pathname, query: id ? { pedido: id } : {} },
      undefined,
      { shallow: true, scroll: true },
    );
  }

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const getStatusClassName = (status: string) => {
    const normalizedStatus = status?.toUpperCase();
    if (
      normalizedStatus === "APROVADO" ||
      normalizedStatus === "ENVIADO" ||
      normalizedStatus === "ENTREGUE"
    ) {
      return "bg-green-100 text-green-800";
    }
    if (normalizedStatus === "RECUSADO" || normalizedStatus === "CANCELADO") {
      return "bg-red-100 text-red-800";
    }
    if (normalizedStatus === "PREPARANDO") {
      return "bg-blue-100 text-blue-800";
    }
    return "bg-yellow-100 text-yellow-800";
  };

  const getStatusLabel = (status: string) => {
    const normalizedStatus = status?.toUpperCase();
    if (normalizedStatus === "APROVADO") return "Pagamento aprovado";
    if (normalizedStatus === "PREPARANDO") return "Em preparo";
    if (normalizedStatus === "ENVIADO") return "Enviado";
    if (normalizedStatus === "ENTREGUE") return "Entregue";
    if (normalizedStatus === "RECUSADO") return "Pagamento recusado";
    if (normalizedStatus === "CANCELANDO") return "Cancelando";
    if (normalizedStatus === "CANCELADO") return "Cancelado";
    return "Aguardando pagamento";
  };

  const getNextStep = (status: string) => {
    const normalizedStatus = status?.toUpperCase();
    if (normalizedStatus === "APROVADO") {
      return "A loja recebeu o pagamento e vai preparar seu pedido.";
    }
    if (normalizedStatus === "PREPARANDO") {
      return "Seu pedido está sendo separado pela loja.";
    }
    if (normalizedStatus === "ENVIADO") {
      return "Confirme aqui quando estiver com seu pedido.";
    }
    if (normalizedStatus === "ENTREGUE") {
      return "Recebimento confirmado. Você já pode avaliar os produtos.";
    }
    if (normalizedStatus === "RECUSADO" || normalizedStatus === "CANCELADO") {
      return "Esse pedido não vai seguir. Se precisar, refaça a compra.";
    }
    return "Finalize o pagamento no checkout para a loja confirmar o pedido.";
  };

  const getStatusIcon = (status: string) => {
    const normalizedStatus = status?.toUpperCase();
    if (normalizedStatus === "APROVADO") return FiCreditCard;
    if (normalizedStatus === "PREPARANDO") return FiPackage;
    if (normalizedStatus === "ENVIADO") return FiTruck;
    if (normalizedStatus === "ENTREGUE") return FiCheckCircle;
    if (normalizedStatus === "RECUSADO" || normalizedStatus === "CANCELADO") {
      return FiXCircle;
    }
    return FiClock;
  };

  const getShippingLabel = (sale: any) => {
    if (sale.shippingMethod?.startsWith("melhor_envio:")) return "Melhor Envio";
    if (sale.shippingMethod === "local_delivery") return "Entrega local";
    if (sale.shippingMethod === "pickup") return "Retirada";
    return sale.shipment ? "Entrega" : "Retirada";
  };

  const parsePriceToCents = (value: any) => {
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

  const getItemsTotalCents = (saleItems: any[]) =>
    saleItems.reduce((total: number, item: any) => {
      const paidPrice = parsePriceToCents(item.price) || 0;
      return total + paidPrice * Number(item.quantity || 0);
    }, 0);

  const getSaleAmounts = (sale: any, saleItems: any[]) => {
    const itemsTotal = getItemsTotalCents(saleItems);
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

  if (loading) {
    return <Loading />;
  }

  return (
    <main className="mx-auto mt-16 min-h-[55vh] max-w-5xl px-4 py-8 text-gray-950 md:mt-28 md:px-6 md:py-12">
      <div className="flex flex-col gap-6">
        {selectedOrder ? (
          <header>
            <button
              type="button"
              onClick={() => showOrder()}
              className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"
            >
              <FiArrowLeft /> Minhas compras
            </button>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Pedido #{selectedOrder.id}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {formatDate(selectedOrder.saleDate)}
            </p>
          </header>
        ) : (
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Minhas compras
          </h1>
        )}

        {error && (
          <div className="rounded-md border border-red-100 bg-red-50 p-4 text-red-700">
            {error}{" "}
            <button onClick={fetchSales} className="underline">
              Tentar novamente
            </button>
          </div>
        )}

        {!error && sales.length === 0 && (
          <div className="bg-white rounded-md border border-gray-100 p-8 text-center flex flex-col items-center gap-3">
            <FiShoppingBag className="text-4xl text-gray-400" />
            <h3 className="text-xl font-semibold">Nenhuma compra ainda</h3>
            <p className="text-gray-600 max-w-md">
              Quando você finalizar um pedido, ele aparece aqui com status,
              itens e valor total.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-4">
          {sales.map((sale) => {
            const isExpanded = expandedSaleId === sale.id;
            if (selectedOrder && !isExpanded) return null;
            const saleItems = sale.items || sale.saleItems || [];
            const StatusIcon = getStatusIcon(sale.status);
            const itemCount =
              saleItems.reduce(
                (total: number, item: any) =>
                  total + Number(item.quantity || 0),
                0,
              ) || 0;
            const amounts = getSaleAmounts(sale, saleItems);
            const requested = sale.cancellationRefund === "REQUESTED";
            const canRequest =
              ["APROVADO", "PREPARANDO"].includes(sale.status) &&
              !sale.cancellationRefund;

            return (
              <article
                key={sale.id}
                className={
                  isExpanded
                    ? ""
                    : "store-card overflow-hidden transition hover:border-gray-400"
                }
              >
                {!isExpanded && (
                  <button
                    type="button"
                    className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 p-4 text-left transition hover:bg-gray-50 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] sm:gap-5 sm:p-5"
                    onClick={() => showOrder(sale.id)}
                  >
                    <span className="row-span-2 overflow-hidden rounded-xl bg-gray-100 sm:row-span-1">
                      {saleItems[0]?.product?.id ? (
                        <ProductPhoto
                          className="h-14 w-14 object-cover sm:h-20 sm:w-20"
                          src={getProductImageUrl(saleItems[0].product.id)}
                          alt=""
                          width={64}
                          height={64}
                          unoptimized
                        />
                      ) : (
                        <StatusIcon className="m-4 h-6 w-6" />
                      )}
                    </span>
                    <span>
                      <span className="block text-xs text-muted">
                        Pedido #{sale.id}
                      </span>
                      <span className="mt-1 line-clamp-1 font-semibold">
                        {saleItems[0]?.product?.name || "Compra"}
                      </span>
                      <span className="mt-1 block text-xs text-gray-500 sm:text-sm">
                        {formatDate(sale.saleDate)} · {itemCount}{" "}
                        {itemCount === 1 ? "item" : "itens"}
                      </span>
                    </span>
                    <span
                      className={`col-start-2 row-start-2 w-fit rounded-full px-2.5 py-1 text-xs sm:col-auto sm:row-auto font-semibold ${getStatusClassName(
                        requested ? "REQUESTED" : sale.status,
                      )}`}
                    >
                      {requested
                        ? "Cancelamento solicitado"
                        : sale.status === "ENVIADO"
                          ? dispatchLabel(sale.shippingMethod)
                          : getStatusLabel(sale.status)}
                    </span>
                    <span className="text-right text-sm font-semibold tabular-nums sm:text-base">
                      {formatSimpleCurrency(amounts.totalCents)}
                    </span>
                    <span className="justify-self-end text-gray-500">
                      <FiChevronRight aria-hidden className="h-5 w-5" />
                    </span>
                  </button>
                )}

                {isExpanded && (
                  <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="grid min-w-0 gap-5">
                      <section className="store-card px-4 py-5 sm:p-6">
                        <div className="text-center">
                          {requested ? (
                            <CancellationPending />
                          ) : (
                            <>
                              <div className="mb-6 flex items-center gap-3 text-left">
                                <span
                                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${getStatusClassName(sale.status)}`}
                                >
                                  <StatusIcon className="h-5 w-5" />
                                </span>
                                <h2 className="text-lg font-semibold">
                                  {sale.status === "ENVIADO"
                                    ? dispatchLabel(sale.shippingMethod)
                                    : getStatusLabel(sale.status)}
                                </h2>
                              </div>
                              <OrderSteps
                                status={sale.status}
                                method={sale.shippingMethod}
                              />
                              {![
                                "ENVIADO",
                                "ENTREGUE",
                                "APROVADO",
                                "PREPARANDO",
                              ].includes(sale.status) && (
                                <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
                                  {sale.cancellationRefund === "REFUNDED"
                                    ? "Estorno confirmado pelo Mercado Pago."
                                    : sale.cancellationRefund === "MANUAL"
                                      ? "Pedido cancelado. Consulte a loja sobre o reembolso."
                                      : sale.status === "CANCELANDO"
                                        ? "Cancelamento em andamento."
                                        : getNextStep(sale.status)}
                                </p>
                              )}
                            </>
                          )}
                          {sale.status === "ENVIADO" && (
                            <OrderReceipt
                              saleId={sale.id}
                              method={sale.shippingMethod}
                              onReceived={() =>
                                setSales((previous) =>
                                  previous.map((order) =>
                                    order.id === sale.id
                                      ? { ...order, status: "ENTREGUE" }
                                      : order,
                                  ),
                                )
                              }
                            />
                          )}
                        </div>
                        {["ENVIADO", "ENTREGUE"].includes(
                          sale.status?.toUpperCase(),
                        ) &&
                          (sale.melhorEnvioTrackingCode ||
                            sale.externalTrackingCode ||
                            (sale.status === "ENVIADO" &&
                              sale.shippingMethod?.startsWith(
                                "melhor_envio:",
                              ))) && (
                            <div className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-800">
                              <p className="mb-1 text-sm font-semibold text-gray-950">
                                Acompanhamento
                              </p>
                              {sale.melhorEnvioTrackingCode ? (
                                <ShipmentTracking
                                  code={sale.melhorEnvioTrackingCode}
                                  sandbox={sale.sandboxTracking === true}
                                  melhorEnvio
                                />
                              ) : sale.externalTrackingCode ? (
                                <p className="mt-1 text-sm">
                                  Código de rastreio:{" "}
                                  {sale.externalTrackingCode}
                                </p>
                              ) : (
                                <p className="mt-1 text-sm">
                                  A transportadora ainda não liberou o código de
                                  rastreio.
                                </p>
                              )}
                            </div>
                          )}
                      </section>
                      <section className="store-card px-4 pt-5 sm:px-6">
                        <h2 className="font-semibold">Itens do pedido</h2>
                        <div className="divide-y divide-gray-100">
                          {saleItems.map((item: any, index: number) => {
                            const paidPrice = parsePriceToCents(item.price);
                            const originalPrice = parsePriceToCents(
                              item.product?.price,
                            );
                            const showOriginalPrice =
                              paidPrice !== null &&
                              originalPrice !== null &&
                              originalPrice > paidPrice;

                            return (
                              <div
                                key={index}
                                className="flex gap-3 py-5 sm:gap-4"
                              >
                                <ProductPhoto
                                  className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-20"
                                  src={getProductImageUrl(item.product.id)}
                                  alt={item.product.name}
                                  width={96}
                                  height={96}
                                  unoptimized
                                  sizes="96px"
                                  style={{ objectFit: "cover" }}
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="break-words text-sm font-semibold sm:text-base">
                                    {item.product.name}
                                  </p>
                                  <p className="text-sm text-gray-500">
                                    Quantidade: {item.quantity}
                                  </p>
                                  {item.variation && (
                                    <p className="text-sm text-gray-500">
                                      Opção: {item.variation}
                                    </p>
                                  )}
                                  <div className="mt-2 flex items-center gap-2 text-sm">
                                    {showOriginalPrice && (
                                      <span className="line-through text-gray-500">
                                        {formatSimpleCurrency(originalPrice)}
                                      </span>
                                    )}
                                    {paidPrice !== null && (
                                      <span className="font-semibold">
                                        {formatSimpleCurrency(paidPrice)}
                                      </span>
                                    )}
                                  </div>
                                  {sale.status?.toUpperCase() === "ENTREGUE" &&
                                    item.id && (
                                      <div className="mt-3 border-t border-gray-100 pt-3">
                                        {reviewedItems.includes(item.id) ? (
                                          <p className="text-sm font-medium text-green-800">
                                            Obrigado por avaliar este produto.
                                          </p>
                                        ) : (
                                          <form
                                            className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end"
                                            onSubmit={async (event) => {
                                              event.preventDefault();
                                              const draft = reviewDrafts[
                                                item.id
                                              ] || { rating: 5, comment: "" };
                                              try {
                                                await createProductReview({
                                                  saleItemId: item.id,
                                                  rating: draft.rating,
                                                  comment: draft.comment,
                                                });
                                                setReviewedItems((current) => [
                                                  ...current,
                                                  item.id,
                                                ]);
                                                setReviewMessage((current) => ({
                                                  ...current,
                                                  [item.id]:
                                                    "Avaliação publicada. Obrigado!",
                                                }));
                                              } catch (reviewError: any) {
                                                setReviewMessage((current) => ({
                                                  ...current,
                                                  [item.id]:
                                                    reviewError.response?.data
                                                      ?.message ||
                                                    "Não foi possível enviar a avaliação.",
                                                }));
                                              }
                                            }}
                                          >
                                            <fieldset className="min-w-0 sm:col-span-2">
                                              <legend className="text-sm font-medium">
                                                Sua avaliação
                                              </legend>
                                              <div className="flex">
                                                {[1, 2, 3, 4, 5].map(
                                                  (rating) => (
                                                    <button
                                                      type="button"
                                                      key={rating}
                                                      aria-label={
                                                        rating === 1
                                                          ? "1 estrela"
                                                          : rating + " estrelas"
                                                      }
                                                      aria-pressed={
                                                        reviewDrafts[item.id]
                                                          ?.rating === rating
                                                      }
                                                      className="grid h-11 w-8 place-items-center text-xl sm:w-10"
                                                      onClick={() =>
                                                        setReviewDrafts(
                                                          (current) => ({
                                                            ...current,
                                                            [item.id]: {
                                                              rating,
                                                              comment:
                                                                current[item.id]
                                                                  ?.comment ||
                                                                "",
                                                            },
                                                          }),
                                                        )
                                                      }
                                                    >
                                                      <FiStar
                                                        className={
                                                          (reviewDrafts[item.id]
                                                            ?.rating || 0) >=
                                                          rating
                                                            ? "fill-current text-amber-500"
                                                            : "text-gray-400"
                                                        }
                                                      />
                                                    </button>
                                                  ),
                                                )}
                                              </div>
                                            </fieldset>
                                            <label className="min-w-0 text-sm text-gray-700">
                                              Comentário (opcional)
                                              <input
                                                maxLength={3000}
                                                className="mt-1 block h-[var(--control-height)] w-full rounded-lg border border-gray-300 px-3"
                                                value={
                                                  reviewDrafts[item.id]
                                                    ?.comment || ""
                                                }
                                                onChange={(event) =>
                                                  setReviewDrafts(
                                                    (current) => ({
                                                      ...current,
                                                      [item.id]: {
                                                        rating:
                                                          current[item.id]
                                                            ?.rating ?? 0,
                                                        comment:
                                                          event.target.value,
                                                      },
                                                    }),
                                                  )
                                                }
                                                placeholder="Como foi sua experiência?"
                                              />
                                            </label>
                                            <button
                                              disabled={
                                                !reviewDrafts[item.id]?.rating
                                              }
                                              className="h-[var(--control-height)] rounded-lg bg-black-1000 px-4 text-sm font-semibold text-white disabled:opacity-40"
                                              type="submit"
                                            >
                                              Avaliar
                                            </button>
                                          </form>
                                        )}
                                        {reviewMessage[item.id] && (
                                          <p
                                            role="status"
                                            className="mt-2 text-xs text-gray-600"
                                          >
                                            {reviewMessage[item.id]}
                                          </p>
                                        )}
                                      </div>
                                    )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    </div>
                    <aside className="store-card min-w-0 p-5 sm:p-6">
                      <div className="grid gap-5 text-sm">
                        <h2 className="text-base font-semibold">
                          Resumo da compra
                        </h2>
                        <div>
                          <p className="flex items-center gap-2 font-semibold">
                            <FiTruck aria-hidden />
                            {getShippingLabel(sale)}
                          </p>
                          {sale.shippingMethod !== "pickup" &&
                            sale.shippingAddress?.street && (
                              <p className="mt-2 leading-6 text-gray-600">
                                {[
                                  sale.shippingAddress.street,
                                  sale.shippingAddress.number,
                                  sale.shippingAddress.district,
                                  sale.shippingAddress.city,
                                  sale.shippingAddress.state,
                                  sale.shippingZip,
                                ]
                                  .filter(Boolean)
                                  .join(", ")}
                              </p>
                            )}
                        </div>
                        <dl className="space-y-3 border-t border-line pt-5 text-gray-600">
                          <div className="flex justify-between">
                            <dt>Produtos</dt>
                            <dd>{formatSimpleCurrency(amounts.itemsCents)}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt>{sale.shipment ? "Frete" : "Retirada"}</dt>
                            <dd>
                              {amounts.shippingCents
                                ? formatSimpleCurrency(amounts.shippingCents)
                                : "Grátis"}
                            </dd>
                          </div>
                          <div className="flex justify-between font-semibold text-gray-950">
                            <dt>Total</dt>
                            <dd>{formatSimpleCurrency(amounts.totalCents)}</dd>
                          </div>
                          {sale.paymentMethod && (
                            <div className="flex justify-between">
                              <dt>Pagamento</dt>
                              <dd className="capitalize">
                                {sale.paymentMethod === "MERCADO_PAGO"
                                  ? "Mercado Pago"
                                  : sale.paymentMethod
                                      .replaceAll("_", " ")
                                      .toLowerCase()}
                              </dd>
                            </div>
                          )}
                        </dl>
                      </div>
                      {canRequest && (
                        <OrderCancellationRequest
                          saleId={sale.id}
                          declined={sale.cancellationDeclined}
                          onRequested={() =>
                            setSales((previous) =>
                              previous.map((order) =>
                                order.id === sale.id
                                  ? {
                                      ...order,
                                      cancellationRefund: "REQUESTED",
                                      cancellationDeclined: false,
                                    }
                                  : order,
                              ),
                            )
                          }
                        />
                      )}
                    </aside>
                  </div>
                )}
              </article>
            );
          })}
          {!selectedOrder && (cursors.length > 0 || hasMore) && (
            <nav
              aria-label="Páginas de compras"
              className="flex justify-between gap-4"
            >
              <button
                disabled={!cursors.length}
                className="p-3 disabled:opacity-40"
                onClick={() => setCursors(cursors.slice(0, -1))}
              >
                Compras mais recentes
              </button>
              <button
                disabled={!hasMore}
                className="p-3 disabled:opacity-40"
                onClick={() =>
                  setCursors([...cursors, sales[sales.length - 1].id])
                }
              >
                Compras anteriores
              </button>
            </nav>
          )}
        </div>
      </div>
    </main>
  );
};

export default ProtectedRoute(Sales);
