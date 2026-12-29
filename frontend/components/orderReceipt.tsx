import { useState } from "react";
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
  method,
  guestToken,
  onReceived,
}: Props) {
  const [review, setReview] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const pickup = method === "pickup";

  async function receive() {
    setPending(true);
    setFailed(false);
    try {
      const { data } = await confirmReceipt(saleId, guestToken);
      if (data?.status !== "ENTREGUE") throw new Error();
      onReceived();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl bg-gray-50 p-4 text-center text-gray-950">
      <p aria-live="polite" className="mb-3 text-sm">
        {review
          ? "Você recebeu todos os itens do pedido #" +
            saleId +
            "? Ao confirmar, a compra será concluída."
          : "Só confirme com o pedido em mãos. Se faltar algo, fale com a loja primeiro."}
      </p>
      {failed && (
        <p role="alert">
          Não conseguimos confirmar. Atualize a página e confira o pedido antes
          de tentar de novo.
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {review && (
          <button
            type="button"
            disabled={pending}
            className="min-h-12 px-4 underline"
            onClick={() => {
              setReview(false);
              setFailed(false);
            }}
          >
            Voltar
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={review ? receive : () => setReview(true)}
          className="min-h-12 rounded-lg bg-gray-950 px-5 font-semibold text-white disabled:opacity-60"
        >
          {pending
            ? "Confirmando…"
            : review
              ? "Confirmar recebimento"
              : pickup
                ? "Já retirei meu pedido"
                : "Recebi meu pedido"}
        </button>
      </div>
    </div>
  );
}
