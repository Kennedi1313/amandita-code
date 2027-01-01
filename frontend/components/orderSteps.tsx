import { FiCheck } from "react-icons/fi";

export default function OrderSteps({
  status,
  method,
}: {
  status: string;
  method?: string;
}) {
  const stage = ["APROVADO", "PREPARANDO", "ENVIADO", "ENTREGUE"].indexOf(
    status,
  );
  if (stage < 0) return null;
  const labels = [
    "Pago",
    "Em preparo",
    method === "pickup"
      ? "Para retirar"
      : method === "local_delivery"
        ? "Em entrega"
        : "Enviado",
    method === "pickup" ? "Retirado" : "Entregue",
  ];
  return (
    <ol aria-label="Andamento do pedido" className="isolate grid grid-cols-4">
      {labels.map((label, index) => (
        <li
          key={label}
          aria-current={stage === index ? "step" : undefined}
          className="relative flex flex-col items-center gap-2 text-center text-xs sm:text-sm"
        >
          {index > 0 && (
            <span
              className={`absolute right-1/2 top-3 h-0.5 w-full ${index <= stage ? "bg-primary" : "bg-gray-200"}`}
            />
          )}
          <span
            className={`relative z-10 grid h-6 w-6 place-items-center rounded-full ring-4 ring-white ${index <= stage ? "bg-primary text-white" : "bg-gray-100 text-gray-500"}`}
          >
            {index <= stage ? <FiCheck aria-hidden /> : index + 1}
          </span>
          <span
            className={
              index === stage ? "font-semibold text-gray-950" : "text-gray-500"
            }
          >
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}
