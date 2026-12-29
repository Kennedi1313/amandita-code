type Props = {
  code: string;
  sandbox: boolean;
  melhorEnvio: boolean;
};

export default function ShipmentTracking({ code, sandbox, melhorEnvio }: Props) {
  return (
    <div className="break-words">
      <p>
        Código de rastreio: <strong>{code}</strong>
      </p>
      {sandbox ? (
        <p className="mt-2 text-sm">
          Envio de teste. O código é simulado e não gera movimentações na
          transportadora.
        </p>
      ) : melhorEnvio ? (
        <a
          href={`https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(code)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        >
          Acompanhar pedido no Melhor Rastreio
        </a>
      ) : null}
    </div>
  );
}
