import ShipmentTracking from "@/components/shipmentTracking";
import GuestReview, { type ReviewItem } from "@/components/guestReview";
import OrderReceipt, { dispatchLabel } from "@/components/orderReceipt";
import OrderCancellationRequest from "@/components/orderCancellationRequest";
import { consumeCheckoutCart } from "@/lib/checkout-cart";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import Head from "next/head";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiCopy,
  FiPackage,
  FiShoppingBag,
} from "react-icons/fi";
import { useShoppingCart } from "@/hooks/use-shopping-cart";
import {
  getGuestMercadoPagoSaleStatus,
  getMercadoPagoSaleStatus,
} from "@/lib/client";

const Success = () => {
  const router = useRouter();
  const { clearCart, cartDetails } = useShoppingCart();
  const [refunded, setRefunded] = useState(false);
  const [saleStatus, setSaleStatus] = useState("PENDENTE");
  const [checkingTimedOut, setCheckingTimedOut] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [method, setMethod] = useState<string>();
  const [sandboxTracking, setSandboxTracking] = useState(false);
  const [trackingCode, setTrackingCode] = useState<string>();
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [receiptConfirmed, setReceiptConfirmed] = useState(false);
  const [cancellationRequested, setCancellationRequested] = useState(false);
  const [lookupFailed, setLookupFailed] = useState(false);
  const supportedProvider =
    router.query.provider === "mercadopago" ||
    router.query.provider === "asaas";
  const saleId = Array.isArray(router.query.saleId)
    ? router.query.saleId[0]
    : router.query.saleId;
  const guestToken = Array.isArray(router.query.guestToken)
    ? router.query.guestToken[0]
    : router.query.guestToken;
  const isGuestOrder = Boolean(guestToken);
  const orderConfirmed =
    supportedProvider &&
    ["APROVADO", "PREPARANDO", "ENVIADO", "ENTREGUE"].includes(saleStatus);
  const paymentRejected =
    saleStatus === "RECUSADO" || saleStatus === "CANCELADO";

  useEffect(() => {
    if (!router.isReady) return;
    if (saleId && orderConfirmed && consumeCheckoutCart(saleId, cartDetails))
      clearCart();
  }, [cartDetails, clearCart, saleId, orderConfirmed, router.isReady]);

  useEffect(() => {
    if (
      !router.isReady ||
      !supportedProvider ||
      !saleId ||
      !/^[1-9]\d*$/.test(saleId)
    )
      return;
    let cancelled = false;

    const checkStatus = async () => {
      for (let attempt = 0; attempt < 90 && !cancelled; attempt += 1) {
        try {
          const response = guestToken
            ? await getGuestMercadoPagoSaleStatus(saleId, guestToken)
            : await getMercadoPagoSaleStatus(saleId);
          const status = String(
            response.data?.status || "PENDENTE",
          ).toUpperCase();
          if (!cancelled) {
            setMethod(response.data?.shippingMethod);
            setSandboxTracking(response.data?.sandboxTracking === true);
            setTrackingCode(response.data?.trackingCode);
            setItems(response.data?.items ?? []);
            setRefunded(response.data?.refunded === true);
            setCancellationRequested(response.data?.cancellationRequested === true);
            setSaleStatus(status);
          }
          if (
            [
              "APROVADO",
              "PREPARANDO",
              "ENVIADO",
              "ENTREGUE",
              "RECUSADO",
              "CANCELADO",
              "CANCELANDO",
            ].includes(status)
          )
            return;
        } catch {
          if (!cancelled && attempt >= 2) {
            setLookupFailed(true);
            return;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      if (!cancelled) setCheckingTimedOut(true);
    };
    checkStatus();
    return () => {
      cancelled = true;
    };
  }, [router.isReady, supportedProvider, saleId, guestToken, receiptConfirmed]);

  if (
    router.isReady &&
    (!supportedProvider || !saleId || !/^[1-9]\d*$/.test(saleId))
  ) {
    return (
      <main className="mx-auto mt-28 max-w-xl px-5 py-12 text-center">
        <h1 className="text-2xl font-semibold">
          Não foi possível identificar o pedido
        </h1>
        <p className="my-4">
          Confira o link de acompanhamento ou consulte suas compras.
        </p>
        <Link href="/sales" className="underline">
          Ver minhas compras
        </Link>
      </main>
    );
  }

  if (lookupFailed) {
    return (
      <main className="mx-auto mt-32 max-w-md px-5 text-center">
        <h1 className="text-2xl font-semibold">
          Não conseguimos consultar seu pedido
        </h1>
        <p className="my-4">
          Não pague novamente.{" "}
          {isGuestOrder
            ? "Verifique se abriu o link privado completo."
            : "Entre com a conta usada na compra e consulte seu histórico."}
        </p>
        <button
          className="min-h-12 px-4 underline"
          onClick={() => router.reload()}
        >
          Consultar de novo
        </button>
        {!isGuestOrder && (
          <Link href="/sales" className="underline">
            Minhas compras
          </Link>
        )}
      </main>
    );
  }

  if (saleStatus === "CANCELANDO" || saleStatus === "CANCELADO") {
    const pending = saleStatus === "CANCELANDO";
    return (
      <main className="mx-auto my-28 max-w-md px-5 py-10 text-center">
        <Head>
          <meta name="robots" content="noindex,nofollow" />
        </Head>
        <p className="text-gray-600">Pedido #{saleId}</p>
        <h1 className="my-3 text-2xl font-bold">
          {pending ? "Cancelamento em andamento" : "Pedido cancelado"}
        </h1>
        {refunded && (
          <p>
            O Mercado Pago confirmou o estorno. O prazo para receber depende da
            forma de pagamento.
          </p>
        )}
        {pending && (
          <button
            type="button"
            className="mt-4 min-h-12 underline"
            onClick={() => router.reload()}
          >
            Atualizar situação
          </button>
        )}
        <Link href="/" className="mt-5 block underline">
          Voltar à loja
        </Link>
      </main>
    );
  }

  const orderMessage =
    {
      APROVADO: "Pagamento aprovado. A loja vai separar seus itens.",
      PREPARANDO: "A loja está preparando seu pedido.",
      ENVIADO:
        method === "pickup"
          ? "Confira com a loja o horário de retirada."
          : "Aguarde a chegada do pedido.",
      ENTREGUE: "Recebimento confirmado. Obrigado pela compra!",
    }[saleStatus] || "Aguarde a resposta do banco. Não faça um novo pagamento.";

  const copyTrackingLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
    } catch {
      window.prompt(
        "Copie o link seguro de acompanhamento do pedido:",
        window.location.href,
      );
    }
  };

  return (
    <main className="md:container xl:max-w-screen-xl mx-auto px-4 py-6 md:px-6 md:py-12 mt-16 md:mt-28 min-h-[70vh]">
      <Head>
        <meta name="referrer" content="no-referrer" />
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <section className="rounded-md border border-gray-100 bg-white px-6 py-12 text-center shadow-sm">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${paymentRejected ? "bg-red-50 text-red-600" : orderConfirmed ? "bg-green-50 text-green-600" : "bg-amber-50 text-amber-600"}`}
        >
          {paymentRejected ? (
            <FiAlertCircle className="h-7 w-7" />
          ) : orderConfirmed ? (
            <FiCheckCircle className="h-7 w-7" />
          ) : (
            <FiAlertCircle className="h-7 w-7" />
          )}
        </div>
        <p
          className={`mt-5 text-sm uppercase tracking-wide ${paymentRejected ? "text-red-700" : orderConfirmed ? "text-green-700" : "text-amber-700"}`}
        >
          {paymentRejected
            ? "Pagamento não aprovado"
            : orderConfirmed
              ? "Pedido confirmado"
              : "Aguardando confirmação"}
        </p>
        <h1 className="mt-1 text-3xl md:text-4xl font-semibold text-gray-950">
          {paymentRejected
            ? "Não foi possível confirmar o pagamento"
            : orderConfirmed
              ? saleStatus === "PREPARANDO"
                ? "Pedido em preparo"
                : saleStatus === "ENVIADO"
                  ? dispatchLabel(method)
                  : saleStatus === "ENTREGUE"
                    ? "Pedido entregue"
                    : "Pedido confirmado"
              : "Estamos confirmando seu pagamento"}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-gray-600">
          {paymentRejected
            ? "O pedido permanece registrado, mas o pagamento não foi aprovado. Você pode tentar novamente ou falar com a loja."
            : checkingTimedOut
              ? isGuestOrder
                ? "Ainda estamos aguardando a confirmação. Mantenha este link para consultar o pedido depois."
                : "Ainda estamos aguardando a confirmação do pagamento. Você pode acompanhar o pedido em Minhas compras; a atualização acontece quando o banco confirmar."
              : orderMessage}
        </p>

        <p className="mt-2 font-semibold">Pedido #{saleId}</p>
        {["ENVIADO", "ENTREGUE"].includes(saleStatus) &&
          (trackingCode ? (
            <div className="mx-auto mt-4 max-w-md rounded-lg bg-blue-50 p-4 text-blue-950">
              <ShipmentTracking
                code={trackingCode}
                sandbox={sandboxTracking}
                melhorEnvio={Boolean(method?.startsWith("melhor_envio:"))}
              />
            </div>
          ) : method?.startsWith("melhor_envio:") &&
            saleStatus === "ENVIADO" ? (
            <p className="mt-3 text-sm">
              A transportadora ainda não liberou o código de rastreio.
            </p>
          ) : null)}
        {saleStatus === "ENTREGUE" &&
          guestToken &&
          saleId &&
          items.length > 0 && (
            <section className="mx-auto mt-6 max-w-md">
              <h2 className="text-xl font-semibold">Avaliações da compra</h2>
              {items.map((item) => (
                <GuestReview
                  key={item.saleItemId}
                  saleId={saleId}
                  token={guestToken}
                  item={item}
                />
              ))}
            </section>
          )}
        {["APROVADO", "PREPARANDO"].includes(saleStatus) && saleId && (
          <OrderCancellationRequest
            key={saleId}
            saleId={saleId}
            guestToken={guestToken}
            requested={cancellationRequested}
            onRequested={() => setCancellationRequested(true)}
          />
        )}
        {saleStatus === "ENVIADO" && saleId && (
          <OrderReceipt
            saleId={saleId}
            guestToken={guestToken}
            method={method}
            onReceived={() => {
              setSaleStatus("ENTREGUE");
              setReceiptConfirmed(true);
            }}
          />
        )}
        {!paymentRejected && saleStatus !== "ENTREGUE" && (
          <button
            type="button"
            className="min-h-12 px-4 underline"
            onClick={() => router.reload()}
          >
            Atualizar situação do pedido
          </button>
        )}
        <div className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-3 text-left md:grid-cols-2">
          <div className="rounded-md border border-gray-100 bg-gray-50 p-4">
            <FiPackage className="text-xl text-black-1000" />
            <p className="mt-2 font-semibold text-gray-950">Próximo passo</p>
            <p className="mt-1 text-sm text-gray-600">
              {paymentRejected
                ? "Confira o motivo da recusa antes de tentar novamente."
                : saleStatus === "ENTREGUE"
                  ? "Tudo certo! Guarde o número do pedido para falar com a loja."
                  : "Quando receber os itens, confirme o recebimento nesta página."}
            </p>
          </div>
          <div className="rounded-md border border-gray-100 bg-gray-50 p-4">
            <FiShoppingBag className="text-xl text-black-1000" />
            <p className="mt-2 font-semibold text-gray-950">Acompanhe</p>
            <p className="mt-1 text-sm text-gray-600">
              {isGuestOrder
                ? "Guarde este link em segurança. Quem tiver acesso poderá confirmar o recebimento e avaliar a compra."
                : "Status, produtos e detalhes ficam salvos em Minhas compras."}
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          {isGuestOrder ? (
            <button
              type="button"
              onClick={copyTrackingLink}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-black-1000 px-5 font-semibold text-white transition hover:opacity-90"
            >
              <FiCopy aria-hidden="true" />{" "}
              {linkCopied ? "Link copiado" : "Copiar link seguro do pedido"}
            </button>
          ) : (
            <Link
              href="/sales"
              className="inline-flex h-11 items-center justify-center rounded-md bg-black-1000 px-5 font-semibold text-white transition hover:opacity-90"
            >
              Ver minhas compras
            </Link>
          )}
          {paymentRejected && (
            <Link
              href="/checkout"
              className="inline-flex h-11 items-center justify-center rounded-md border border-gray-200 px-5 font-semibold text-gray-700 transition hover:border-gray-300"
            >
              Tentar novamente
            </Link>
          )}
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-md border border-gray-200 px-5 font-semibold text-gray-700 transition hover:border-gray-300"
          >
            Continuar comprando
          </Link>
        </div>
      </section>
    </main>
  );
};

export default function SuccessPage() {
  const router = useRouter();
  return <Success key={router.asPath} />;
}
