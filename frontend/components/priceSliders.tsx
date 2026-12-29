import { priceSteps, priceToCents } from "@/lib/priceFilter";
import { formatCurrency } from "@/lib/utils";

type PriceFields = { minPrice: string; maxPrice: string };

export default function PriceSliders({
  values,
  onChange,
  error,
}: {
  values: PriceFields;
  onChange: (next: Partial<PriceFields>) => void;
  error: string;
}) {
  const min = priceToCents(values.minPrice);
  const max = priceToCents(values.maxPrice);

  function slide(lower: boolean, index: number) {
    const amount = priceSteps[index];
    if (amount === undefined) return onChange({ maxPrice: "" });
    const text = String(amount);
    if (lower) {
      onChange({
        minPrice: amount === 0 ? "" : text,
        maxPrice: max !== null && amount * 100 > max ? text : values.maxPrice,
      });
    } else {
      onChange({
        maxPrice: text,
        minPrice: min !== null && amount * 100 < min ? text : values.minPrice,
      });
    }
  }

  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="text-sm font-semibold text-gray-950">
        Faixa de preço
      </legend>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {(["minPrice", "maxPrice"] as const).map((key) => {
          const lower = key === "minPrice";
          const label = lower ? "Preço mínimo" : "Preço máximo";
          const cents = lower ? (min ?? 0) : max;
          const last = priceSteps.length - 1;
          const position =
            cents === null
              ? last + 1
              : priceSteps.findIndex((step) => step * 100 >= cents);
          return (
            <div key={key} className="min-w-0">
              <label className="block text-xs font-medium text-gray-700">
                {label}
                <span className="mt-1 flex min-h-11 items-center gap-1 rounded-lg border border-gray-300 px-2 focus-within:ring-2 focus-within:ring-gray-900">
                  <span aria-hidden="true">R$</span>
                  <input
                    inputMode="decimal"
                    placeholder={lower ? "0,00" : "Sem limite"}
                    value={values[key]}
                    onChange={(e) => onChange({ [key]: e.target.value })}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "price-error" : undefined}
                    className="min-w-0 w-full bg-transparent text-base text-gray-950 outline-none"
                  />
                </span>
              </label>
              <input
                type="range"
                min={0}
                max={lower ? last : last + 1}
                value={position < 0 ? last : position}
                aria-label={label}
                aria-valuetext={
                  cents === null ? "Sem limite" : formatCurrency(cents)
                }
                onChange={(e) => slide(lower, Number(e.target.value))}
                className="block h-11 w-full cursor-pointer accent-gray-950 focus-visible:outline-offset-2"
              />
            </div>
          );
        })}
      </div>
      {error && (
        <p id="price-error" role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}
