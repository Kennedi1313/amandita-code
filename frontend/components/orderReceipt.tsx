import { useId, useRef, useState } from "react";
import { FiCheck, FiPackage, FiX } from "react-icons/fi";
import { confirmReceipt } from "@/lib/client";

export function dispatchLabel(method?: string) {
  if (method === "pickup") return "Pronto para retirada";
  if (method === "local_delivery") return "Saiu para entrega";
  return "Pedido enviado";
}

type Props = {
  saleId: string | number;
  method?: string;
  guestToken?: string;
  onReceived: () => void;
};

export default function OrderReceipt({
  saleId,
  guestToken,
  method,
  onReceived,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const pickup = method === "pickup";

  async function receive() {
    if (pending) return;
    setPending(true);
    setFailed(false);
    try {
      const { data } = await confirmReceipt(saleId, guestToken);
      if (data?.status !== "ENTREGUE") throw new Error();
      dialog.current?.close();
      onReceived();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setFailed(false);
          dialog.current?.showModal();
        }}
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-black-1000 px-5 text-sm font-semibold text-white transition hover:bg-gray-800 sm:w-auto"
      >
        <FiCheck aria-hidden className="h-4 w-4" />
        {pickup ? "Já retirei meu pedido" : "Recebi meu pedido"}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        className="fixed inset-x-0 bottom-0 top-auto m-auto w-full max-w-md rounded-t-2xl bg-white p-6 text-left text-gray-950 shadow-xl backdrop:bg-black/50 sm:top-0 sm:rounded-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
            <FiPackage aria-hidden /> Pedido #{saleId}
          </div>
          <button
            type="button"
            aria-label="Fechar"
            disabled={pending}
            onClick={() => dialog.current?.close()}
            className="-mr-2 grid h-11 w-11 place-items-center rounded-full hover:bg-gray-100"
          >
            <FiX aria-hidden className="h-5 w-5" />
          </button>
        </div>
        <h2 id={title} className="mt-3 text-xl font-semibold">
          Recebeu todos os itens?
        </h2>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Ao confirmar, você conclui a compra e já pode avaliar os produtos.
        </p>
        {failed && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800"
          >
            Não foi possível confirmar. Atualize o pedido e tente novamente.
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            disabled={pending}
            onClick={receive}
            className="min-h-12 rounded-lg bg-black-1000 px-4 text-sm font-semibold text-white disabled:opacity-60 sm:flex-1"
          >
            {pending ? "Confirmando…" : "Sim, recebi tudo"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => dialog.current?.close()}
            className="min-h-12 rounded-lg px-4 text-sm font-semibold hover:bg-gray-50 sm:flex-1"
          >
            Ainda não
          </button>
        </div>
      </dialog>
    </>
  );
}
