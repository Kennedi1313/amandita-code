import { useId, useRef, useState } from "react";
import { FiClock, FiShoppingBag, FiX } from "react-icons/fi";
import { requestOrderCancellation } from "@/lib/client";

type Props = {
  saleId: string | number;
  guestToken?: string;
  declined?: boolean;
  onRequested: () => void;
};

export default function OrderCancellationRequest({
  saleId,
  guestToken,
  declined,
  onRequested,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await requestOrderCancellation(saleId, guestToken);
      dialog.current?.close();
      onRequested();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mt-4 flex flex-col items-center border-t border-gray-200 pt-2">
        {declined && (
          <p role="status" className="mt-2 text-center text-sm text-gray-700">
            A loja recusou o cancelamento. Seu pedido segue em andamento.
          </p>
        )}
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            setError(false);
            dialog.current?.showModal();
          }}
          className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-red-700"
        >
          {declined
            ? "Solicitar cancelamento novamente"
            : "Solicitar cancelamento"}
        </button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        aria-describedby={title + "-description"}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        className="fixed inset-x-0 bottom-0 top-auto m-auto w-full max-w-md rounded-t-2xl bg-white p-6 text-left text-gray-950 shadow-xl backdrop:bg-black/50 sm:top-0 sm:rounded-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
            <FiShoppingBag aria-hidden /> Pedido #{saleId}
          </div>
          <button
            type="button"
            aria-label="Fechar"
            disabled={busy}
            onClick={() => dialog.current?.close()}
            className="-mr-2 grid h-11 w-11 place-items-center rounded-full hover:bg-gray-100"
          >
            <FiX aria-hidden className="h-5 w-5" />
          </button>
        </div>
        <h2 id={title} className="mt-3 text-xl font-semibold">
          Solicitar cancelamento?
        </h2>
        <p
          id={title + "-description"}
          className="mt-2 text-sm leading-6 text-gray-600"
        >
          A loja vai analisar o pedido. O cancelamento e o reembolso dependem da
          confirmação dela.
        </p>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800"
          >
            Não conseguimos confirmar o envio. Atualize o pedido ou tente
            novamente.
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="min-h-12 rounded-lg bg-black-1000 px-4 text-sm font-semibold text-white disabled:opacity-60 sm:flex-1"
          >
            {busy
              ? "Enviando…"
              : error
                ? "Tentar novamente"
                : "Enviar solicitação"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => dialog.current?.close()}
            className="min-h-12 rounded-lg px-4 text-sm font-semibold hover:bg-gray-50 sm:flex-1"
          >
            Manter pedido
          </button>
        </div>
      </dialog>
    </>
  );
}

export function CancellationPending() {
  return (
    <div
      role="status"
      className="mx-auto flex max-w-md items-start gap-3 rounded-xl bg-amber-50 p-4 text-left text-amber-950"
    >
      <FiClock aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p className="font-semibold">Cancelamento solicitado</p>
        <p className="mt-1 text-sm">Aguardando a resposta da loja.</p>
      </div>
    </div>
  );
}
