import { useState } from "react";
import { requestOrderCancellation } from "@/lib/client";

type Props = {
  saleId: string | number;
  guestToken?: string;
  requested?: boolean;
  onRequested?: () => void;
};

export default function OrderCancellationRequest({
  saleId, guestToken, requested, onRequested,
}: Props) {
  const [sent, setSent] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function submit() {
    setBusy(true);
    setError(false);
    try {
      await requestOrderCancellation(saleId, guestToken);
      setSent(true);
      onRequested?.();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (requested || sent) {
    return <p role="status" className="mt-3 text-sm">Solicitação de cancelamento enviada à loja.</p>;
  }

  return (
    <div className="mt-3">
      {confirm && <p className="text-sm">Enviar uma solicitação de cancelamento à loja?</p>}
      {error && <p role="alert" className="text-sm text-red-700">Não foi possível enviar. Tente novamente.</p>}
      {confirm ? (
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy} onClick={submit} className="min-h-11 font-semibold underline">
            {busy ? "Enviando…" : "Enviar solicitação"}
          </button>
          <button type="button" disabled={busy} onClick={() => setConfirm(false)} className="min-h-11">Voltar</button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="min-h-11 text-sm underline">
          Solicitar cancelamento
        </button>
      )}
    </div>
  );
}
