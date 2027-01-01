import OrderSteps from "@/components/orderSteps";
import ShipmentTracking from "@/components/shipmentTracking";
import GuestReview, { type ReviewItem } from "@/components/guestReview";
import OrderReceipt, { dispatchLabel } from "@/components/orderReceipt";
import OrderCancellationRequest, {
  CancellationPending,
} from "@/components/orderCancellationRequest";
import { consumeCheckoutCart } from "@/lib/checkout-cart";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import Head from "next/head";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiCopy,
  FiClock,
  FiRefreshCw,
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
  const [cancellationDeclined, setCancellationDeclined] = useState(false);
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
            setCancellationDeclined(
              response.data?.cancellationDeclined === true,
            );
            setCancellationRequested(
              response.data?.cancellationRequested === true,
            );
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

  if (
    cancellationRequested &&
    ["APROVADO", "PREPARANDO"].includes(saleStatus)
  ) {
    return (
      <main className="store-card mx-auto my-32 max-w-lg px-6 py-10 text-center">
        <Head>
          <meta name="referrer" content="no-referrer" />
          <meta name="robots" content="noindex,nofollow" />
        </Head>
        <h1 className="mb-5 text-2xl font-semibold">Pedido #{saleId}</h1>
        <CancellationPending />
        <button
          type="button"
          className="mt-6 min-h-12 w-full rounded-lg bg-black-1000 px-4 font-semibold text-white"
          onClick={() => router.reload()}
        >
          Atualizar pedido
        </button>
        {isGuestOrder ? (
          <button
            type="button"
            className="mt-2 min-h-12 px-4 text-sm font-medium"
            onClick={copyTrackingLink}
          >
            {linkCopied ? "Link copiado" : "Copiar link do pedido"}
          </button>
        ) : (
          <Link href="/sales" className="mt-4 block text-sm font-medium">
            Minhas compras
          </Link>
        )}
      </main>
    );
  }

  if (saleStatus === "CANCELANDO" || saleStatus === "CANCELADO") {
    const pending = saleStatus === "CANCELANDO";
    return (
      <main className="store-card mx-auto my-32 max-w-lg px-6 py-10 text-center">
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
        {!pending && !refunded && (
          <p className="mt-3 text-sm text-gray-600">
            Se já pagou, consulte a loja sobre o reembolso.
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
    }[saleStatus] || "Estamos consultando o banco. Não pague novamente.";

  async function copyTrackingLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
    } catch {
      window.prompt(
        "Copie o link seguro de acompanhamento do pedido:",
        window.location.href,
      );
    }
  }

  const title = paymentRejected
    ? "Pagamento não aprovado"
    : !orderConfirmed
      ? "Aguardando pagamento"
      : saleStatus === "ENVIADO"
        ? dispatchLabel(method)
        : saleStatus === "ENTREGUE"
          ? "Pedido entregue"
          : saleStatus === "PREPARANDO"
            ? "Pedido em preparo"
            : "Pedido confirmado";
  const StatusIcon = paymentRejected
    ? FiAlertCircle
    : orderConfirmed
      ? FiCheckCircle
      : FiClock;
  return (
    <main className="mx-auto mt-16 min-h-[65vh] max-w-2xl px-4 py-8 md:mt-28 md:py-12">
      <Head>
        <title>{title}</title>
        <meta name="referrer" content="no-referrer" />
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <section className="store-card px-5 py-7 text-center sm:p-9">
        <div
          className={`mx-auto grid h-14 w-14 place-items-center rounded-full ${paymentRejected ? "bg-red-50 text-red-700" : orderConfirmed ? "bg-green-50 text-primary" : "bg-amber-50 text-amber-700"}`}
        >
          <StatusIcon aria-hidden className="h-7 w-7" />
        </div>
        <p className="mt-4 text-sm font-medium text-muted">Pedido #{saleId}</p>
        <h1
          role="status"
          className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
        >
          {title}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
          {paymentRejected
            ? "Confira os dados ou escolha outra forma de pagamento."
            : checkingTimedOut
              ? "O banco ainda não confirmou o pagamento. Consulte este pedido antes de pagar de novo."
              : orderMessage}
        </p>
        {orderConfirmed && (
          <div className="my-6 border-y border-line py-6">
            <OrderSteps status={saleStatus} method={method} />
          </div>
        )}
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
        <div className="mx-auto mt-6 grid max-w-sm gap-2">
          {paymentRejected ? (
            <Link href="/checkout" className="store-button-primary">
              Tentar novamente
            </Link>
          ) : isGuestOrder ? (
            <>
              <p className="mb-1 text-sm text-muted">
                Guarde este link privado para acompanhar a compra.
              </p>
              <button
                type="button"
                onClick={copyTrackingLink}
                className="store-button-primary"
              >
                <FiCopy aria-hidden />{" "}
                {linkCopied ? "Link copiado" : "Copiar link do pedido"}
              </button>
            </>
          ) : (
            <Link href="/sales" className="store-button-primary">
              Ver minhas compras
            </Link>
          )}
          {!paymentRejected && saleStatus !== "ENTREGUE" && (
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line text-sm font-medium hover:bg-canvas"
              onClick={() => router.reload()}
            >
              <FiRefreshCw aria-hidden /> Atualizar pedido
            </button>
          )}
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center text-sm font-medium text-muted hover:text-ink"
          >
            Continuar comprando
          </Link>
        </div>
        {["APROVADO", "PREPARANDO"].includes(saleStatus) && saleId && (
          <OrderCancellationRequest
            key={saleId}
            declined={cancellationDeclined}
            saleId={saleId}
            guestToken={guestToken}
            onRequested={() => setCancellationRequested(true)}
          />
        )}
      </section>
    </main>
  );
};

export default function SuccessPage() {
  const router = useRouter();
  return <Success key={router.asPath} />;
}
