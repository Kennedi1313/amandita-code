import { useState, type FormEvent } from "react";
import { createGuestReview } from "@/lib/client";

export type ReviewItem = {
  saleItemId: number;
  productName: string;
  reviewed: boolean;
};

type Props = {
  saleId: string;
  token: string;
  item: ReviewItem;
};

export default function GuestReview({ saleId, token, item }: Props) {
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || saved || item.reviewed) return;
    const form = new FormData(event.currentTarget);
    setSending(true);
    setFailed(false);
    try {
      await createGuestReview(saleId, {
        token,
        saleItemId: item.saleItemId,
        rating: Number(form.get("rating")),
        comment: String(form.get("comment") || "").trim(),
      });
      setSaved(true);
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-gray-200 p-4 text-left">
      <h3 className="break-words font-semibold">{item.productName}</h3>
      {saved || item.reviewed ? (
        <p role="status" className="mt-2 text-green-800">
          Obrigado por avaliar este produto!
        </p>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <label className="block text-sm font-medium">
            Nota do produto
            <select
              name="rating"
              required
              defaultValue=""
              className="mt-1 block min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base"
            >
              <option disabled value="">
                Escolha uma nota
              </option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "estrela" : "estrelas"}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Comentário público (opcional)
            <textarea
              name="comment"
              rows={3}
              maxLength={3000}
              placeholder="O que achou do produto?"
              className="mt-1 block w-full rounded-lg border border-gray-300 p-3 text-base"
            />
          </label>
          <p className="text-sm text-gray-600">Evite incluir dados pessoais.</p>
          {failed && (
            <p role="alert" className="text-sm text-red-800">
              Não conseguimos confirmar o envio. Atualize a página para conferir
              se sua avaliação foi salva.
            </p>
          )}
          <button
            type="submit"
            disabled={sending}
            className="min-h-12 w-full rounded-lg bg-gray-950 px-4 font-semibold text-white disabled:opacity-60"
          >
            {sending ? "Enviando…" : "Enviar avaliação"}
          </button>
        </form>
      )}
    </div>
  );
}
