import { FiCheck } from "react-icons/fi";

type Props = {
  currentStep: 1 | 2 | 3;
  onStepChange: (step: 1 | 2 | 3) => void;
  whatsapp: boolean;
  requiresAddress: boolean;
  atAddress: boolean;
  onAddress: () => void;
};

export default function CheckoutStepper({
  currentStep,
  onStepChange,
  whatsapp,
  requiresAddress,
  atAddress,
  onAddress,
}: Props) {
  const steps = [
    {
      label: "Contato",
      visible: !whatsapp,
      current: currentStep === 1,
      go: () => onStepChange(1),
    },
    {
      label: "Entrega",
      visible: true,
      current: currentStep === 2 && !atAddress,
      go: () => onStepChange(2),
    },
    {
      label: "Endereço",
      visible: requiresAddress && currentStep !== 1,
      current: atAddress,
      go: onAddress,
    },
    {
      label: whatsapp ? "Revisão" : "Pagamento",
      visible: true,
      current: currentStep === 3,
      go: () => onStepChange(3),
    },
  ].filter((step) => step.visible);
  const current = steps.findIndex((step) => step.current);
  return (
    <nav aria-label="Etapas da compra" className="w-full sm:w-auto">
      <ol className="isolate flex">
        {steps.map(({ label, go }, index) => (
          <li key={label} className="relative flex-1 sm:min-w-24">
            {index > 0 && (
              <span
                aria-hidden
                className={`absolute right-1/2 top-3 h-px w-full ${index <= current ? "bg-primary" : "bg-gray-200"}`}
              />
            )}
            <button
              type="button"
              disabled={index >= current}
              aria-current={index === current ? "step" : undefined}
              onClick={go}
              className={`flex min-h-11 w-full flex-col items-center gap-1 text-xs enabled:hover:underline ${index === current ? "font-semibold text-ink" : "text-muted"}`}
            >
              <span
                className={`relative z-10 grid h-6 w-6 place-items-center rounded-full ring-4 ring-[#fbfaf9] ${index <= current ? "bg-primary text-white" : "bg-gray-200"}`}
              >
                {index < current ? <FiCheck aria-hidden /> : index + 1}
              </span>
              {label}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
