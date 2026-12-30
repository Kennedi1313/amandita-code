import ShipmentTracking from "@/components/shipmentTracking";
import OrderReceipt, { dispatchLabel } from "@/components/orderReceipt";
import OrderCancellationRequest from "@/components/orderCancellationRequest";
import React, { useCallback, useEffect, useState } from "react";
import { getSalesByCustomerEmail } from "@/lib/client";
import { getProductImageUrl } from "@/lib/productClient";
import { useAuth } from "@/components/Context/authContext";
import ProtectedRoute from "../protectedRoute";
import { formatDate, formatSimpleCurrency } from "@/lib/utils";
import {
  FiChevronDown,
  FiChevronUp,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiPackage,
  FiShoppingBag,
  FiTruck,
  FiXCircle,
} from "react-icons/fi";
import Loading from "@/components/loading";
import ProductPhoto from "@/components/productPhoto";
import { createProductReview, getMyReviewedSaleItems } from "@/lib/client";

const Sales = () => {
  const { customer } = useAuth();
  const [sales, setSales] = useState([] as any[]);
  const [expandedSaleId, setExpandedSaleId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewedItems, setReviewedItems] = useState<number[]>([]);
  const [reviewDrafts, setReviewDrafts] = useState<Record<number, { rating: number; comment: string }>>({});
  const [reviewMessage, setReviewMessage] = useState<Record<number, string>>({});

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
      const response = await getSalesByCustomerEmail(customer.username, beforeId);
      setSales(response.data.content);
      setHasMore(!response.data.last);
      setExpandedSaleId(null);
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

  const toggleAccordion = (saleId: number) => {
    setExpandedSaleId(expandedSaleId === saleId ? null : saleId);
  };

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const getStatusClassName = (status: string) => {
    const normalizedStatus = status?.toUpperCase();
    if (normalizedStatus === "APROVADO" || normalizedStatus === "ENVIADO" || normalizedStatus === "ENTREGUE") {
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
    const totalIsInReais = rawTotal > 0 && (itemsTotal === 0 || rawTotal < itemsTotal);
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
    <div className="md:container xl:max-w-screen-xl mx-auto px-4 py-6 md:px-6 md:py-12 mt-16 md:mt-28 min-h-[40vh]">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl md:text-4xl font-semibold text-gray-950">
            Histórico
          </h1>
          <p className="mt-2 text-base md:text-lg text-gray-600">
            {sales.length} {sales.length === 1 ? "pedido" : "pedidos"} nesta página
          </p>
        </div>

        {error && (
          <div className="rounded-md border border-red-100 bg-red-50 p-4 text-red-700">
            {error} <button onClick={fetchSales} className="underline">Tentar novamente</button>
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
            const saleItems = sale.items || sale.saleItems || [];
            const StatusIcon = getStatusIcon(sale.status);
            const itemCount =
              saleItems.reduce(
                (total: number, item: any) => total + Number(item.quantity || 0),
                0,
              ) || 0;
            const amounts = getSaleAmounts(sale, saleItems);

            return (
              <article
                key={sale.id}
                className="bg-white rounded-md border border-gray-100 overflow-hidden"
              >
                <button
                  className="w-full p-4 md:p-5 flex flex-col md:flex-row gap-4 md:items-center md:justify-between text-left"
                  aria-expanded={isExpanded}
                  onClick={() => toggleAccordion(sale.id)}
                >
                  <div className="flex gap-3 items-start">
                    <div className="h-11 w-11 rounded-md bg-gray-100 flex items-center justify-center shrink-0">
                      <StatusIcon className="text-xl" />
                    </div>
                    <div>
                      <p className="font-semibold">Pedido #{sale.id}</p>
                      <p className="text-sm text-gray-500">
                        {formatDate(sale.saleDate)}
                      </p>
                      <p className="text-sm text-gray-500">
                        {itemCount} {itemCount === 1 ? "item" : "itens"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClassName(
                        sale.status,
                      )}`}
                    >
                      {sale.status === "ENVIADO" ? dispatchLabel(sale.shippingMethod) : getStatusLabel(sale.status)}
                    </span>
                    <span className="font-semibold">
                      {formatSimpleCurrency(amounts.totalCents)}
                    </span>
                    {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-gray-100 p-4 md:p-5 bg-gray-50">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                      <div>
                        <p className="text-xs uppercase text-gray-500">
                          Cliente
                        </p>
                        <p className="font-medium">
                          {sale.customer?.name || "Sem cliente"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase text-gray-500">
                          Entrega
                        </p>
                        <p className="font-medium flex gap-2 items-center">
                          <FiTruck />
                          {getShippingLabel(sale)}
                        </p>
                        <p className="text-sm text-gray-500">
                          Frete: {sale.shipment
                            ? amounts.shippingCents > 0
                              ? formatSimpleCurrency(amounts.shippingCents)
                              : "Grátis"
                            : "Grátis na retirada"}
                        </p>
                        {sale.shippingAddress && sale.shippingMethod !== "pickup" && (
                          <p className="mt-1 text-sm text-gray-500">
                            {sale.shippingAddress.street}, {sale.shippingAddress.number} - {sale.shippingAddress.district}, {sale.shippingAddress.city}/{sale.shippingAddress.state || "--"} · CEP {sale.shippingZip}
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="text-xs uppercase text-gray-500">
                          Valor total
                        </p>
                        <p className="font-medium">
                          {formatSimpleCurrency(amounts.totalCents)}
                        </p>
                      </div>
                    </div>

                    <div className="mb-4 rounded-md border border-gray-100 bg-white p-3">
                      <p className="text-xs uppercase text-gray-500">
                        Próximo passo
                      </p>
                      <p className="mt-1 font-medium">
                        {sale.cancellationRefund === "REFUNDED"
                          ? "Estorno confirmado pelo Mercado Pago."
                          : sale.status === "CANCELANDO"
                            ? "Cancelamento em andamento."
                            : getNextStep(sale.status)}
                      </p>
                      {sale.status === "ENVIADO" && (
                        <OrderReceipt
                          saleId={sale.id}
                          method={sale.shippingMethod}
                          onReceived={() => setSales(previous => previous.map(order =>
                            order.id === sale.id ? { ...order, status: "ENTREGUE" } : order
                          ))}
                        />
                      )}
                      {["APROVADO", "PREPARANDO"].includes(sale.status) && !sale.cancellationRefund && (
                        <OrderCancellationRequest saleId={sale.id} />
                      )}
                      {sale.cancellationRefund === "REQUESTED" && (
                        <p role="status" className="mt-2 text-sm">Solicitação de cancelamento enviada à loja.</p>
                      )}
                      {sale.paymentMethod && (
                        <p className="mt-1 text-sm text-gray-500">
                          Pagamento: {sale.paymentMethod}
                        </p>
                      )}
                    </div>

                    {["ENVIADO", "ENTREGUE"].includes(
                      sale.status?.toUpperCase(),
                    ) && (
                      <div className="mb-4 rounded-md border border-blue-100 bg-blue-50 p-3 text-blue-950">
                        <p className="text-xs uppercase text-blue-700">Acompanhamento</p>
                        {sale.melhorEnvioTrackingCode ? (
                          <ShipmentTracking
                            code={sale.melhorEnvioTrackingCode}
                            sandbox={sale.sandboxTracking === true}
                            melhorEnvio
                          />
                        ) : sale.externalTrackingCode ? (
                          <p className="mt-1 text-sm">
                            Código de rastreio: {sale.externalTrackingCode}
                          </p>
                        ) : sale.shippingMethod?.startsWith("melhor_envio:") ? (
                          <p className="mt-1 text-sm">O código de rastreio ainda não foi disponibilizado.</p>
                        ) : sale.shippingMethod === "local_delivery" ? (
                          <p className="mt-1 text-sm">Entrega local sem código de rastreio.</p>
                        ) : (
                          <p className="mt-1 text-sm">Retirada na loja sem código de rastreio.</p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-col gap-3">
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
                            className="bg-white rounded-md border border-gray-100 p-3 flex gap-3"
                          >
                            <ProductPhoto
                              className="w-20 h-20 md:w-24 md:h-24 object-cover rounded-md shrink-0"
                              src={getProductImageUrl(item.product.id)}
                              alt={item.product.name}
                              width={96}
                              height={96}
                              unoptimized
                              sizes="96px"
                              style={{ objectFit: "cover" }}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold truncate">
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
                              <div className="text-sm mt-1 flex flex-col">
                                {showOriginalPrice && (
                                  <span className="line-through text-red-600">
                                    {formatSimpleCurrency(originalPrice)}
                                  </span>
                                )}
                                {paidPrice !== null && (
                                  <span className="font-semibold">
                                    {formatSimpleCurrency(paidPrice)}
                                  </span>
                                )}
                              </div>
                              {sale.status?.toUpperCase() === "ENTREGUE" && item.id && (
                                <div className="mt-3 border-t border-gray-100 pt-3">
                                  {reviewedItems.includes(item.id) ? (
                                    <p className="text-sm font-medium text-green-800">Obrigado por avaliar este produto.</p>
                                  ) : (
                                    <form className="grid gap-2 sm:grid-cols-[auto_1fr_auto] sm:items-end" onSubmit={async (event) => {
                                      event.preventDefault();
                                      const draft = reviewDrafts[item.id] || { rating: 5, comment: "" };
                                      try {
                                        await createProductReview({ saleItemId: item.id, rating: draft.rating, comment: draft.comment });
                                        setReviewedItems((current) => [...current, item.id]);
                                        setReviewMessage((current) => ({ ...current, [item.id]: "Avaliação publicada. Obrigado!" }));
                                      } catch (reviewError: any) {
                                        setReviewMessage((current) => ({ ...current, [item.id]: reviewError.response?.data?.message || "Não foi possível enviar a avaliação." }));
                                      }
                                    }}>
                                      <label className="text-sm text-gray-700">Sua nota
                                        <select aria-label="Nota do produto" className="mt-1 block min-h-10 rounded-lg border border-gray-300 bg-white px-2" value={reviewDrafts[item.id]?.rating ?? 5} onChange={(event) => setReviewDrafts((current) => ({ ...current, [item.id]: { rating: Number(event.target.value), comment: current[item.id]?.comment || "" } }))}>
                                          {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} estrelas</option>)}
                                        </select>
                                      </label>
                                      <label className="min-w-0 text-sm text-gray-700">Comentário (opcional)
                                        <input maxLength={3000} className="mt-1 min-h-10 w-full rounded-lg border border-gray-300 px-3" value={reviewDrafts[item.id]?.comment || ""} onChange={(event) => setReviewDrafts((current) => ({ ...current, [item.id]: { rating: current[item.id]?.rating ?? 5, comment: event.target.value } }))} placeholder="Como foi sua experiência?" />
                                      </label>
                                      <button className="min-h-10 rounded-lg bg-gray-950 px-4 text-sm font-semibold text-white" type="submit">Avaliar</button>
                                    </form>
                                  )}
                                  {reviewMessage[item.id] && <p role="status" className="mt-2 text-xs text-gray-600">{reviewMessage[item.id]}</p>}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
          {(cursors.length > 0 || hasMore) && (
            <nav aria-label="Páginas de compras" className="flex justify-between gap-4">
              <button disabled={!cursors.length} className="p-3 disabled:opacity-40"
                onClick={() => setCursors(cursors.slice(0, -1))}>Compras mais recentes</button>
              <button disabled={!hasMore} className="p-3 disabled:opacity-40"
                onClick={() => setCursors([...cursors, sales[sales.length - 1].id])}>Compras anteriores</button>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProtectedRoute(Sales);
