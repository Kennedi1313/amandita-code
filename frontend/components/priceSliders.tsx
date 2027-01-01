import * as Slider from "@radix-ui/react-slider";
import { centsToPrice, priceToCents, type PriceRange } from "@/lib/priceFilter";
import { formatCurrency } from "@/lib/utils";

type PriceFields = { minPrice: string; maxPrice: string };

export default function PriceSliders({
  values,
  onChange,
  error,
  range,
}: {
  values: PriceFields;
  onChange: (next: Partial<PriceFields>) => void;
  error: string;
  range?: PriceRange | null;
}) {
  const min = range?.minPrice ?? null;
  const max = range?.maxPrice ?? null;
  const hasRange = min !== null && max !== null && max > min;
  const steps = hasRange ? Math.min(1000, max - min) : 1;

  function position(raw: string, fallback: number) {
    const cents = priceToCents(raw);
    if (cents === null || !hasRange) return fallback;
    return Math.max(0, Math.min(steps, Math.round(((cents - min) / (max - min)) * steps)));
  }

  function amount(position: number) {
    return hasRange ? Math.round(min + ((max - min) * position) / steps) : 0;
  }

  const start = position(values.minPrice, 0);
  const stop = Math.max(start, position(values.maxPrice, steps));
  return (
    <fieldset className="min-w-0">
      <legend className="font-semibold text-gray-950">Faixa de preço</legend>
      {hasRange && <Slider.Root
        className="relative my-2 flex h-11 w-full touch-none select-none items-center"
        min={0}
        max={steps}
        value={[start, stop]}
        onValueChange={([low, high]) => {
          onChange({
            minPrice: low === start
              ? values.minPrice
              : low === 0 ? "" : centsToPrice(amount(low)),
            maxPrice: high === stop
              ? values.maxPrice
              : high === steps ? "" : centsToPrice(amount(high)),
          });
        }}
      >
        <Slider.Track className="relative h-1.5 grow rounded-full bg-gray-200">
          <Slider.Range className="absolute h-full rounded-full bg-primary" />
        </Slider.Track>
        {["Preço mínimo", "Preço máximo"].map((label, index) => {
          const value = index === 0 ? start : stop;
          return (
            <Slider.Thumb
              key={label}
              aria-label={label}
              aria-valuetext={formatCurrency(amount(value))}
              className="block h-6 w-6 cursor-grab rounded-full border-2 border-gray-950 bg-white shadow-sm focus-visible:outline focus-visible:outline-offset-4 active:cursor-grabbing"
            />
          );
        })}
      </Slider.Root>}
      {!hasRange && min !== null && max === min && (
        <p className="my-2 text-sm text-gray-600">{formatCurrency(min)}</p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {(["minPrice", "maxPrice"] as const).map((key) => (
          <label
            key={key}
            className="min-w-0 text-xs font-medium text-gray-600"
          >
            {key === "minPrice" ? "Preço mínimo" : "Preço máximo"}
            <span className="mt-1 flex h-11 items-center gap-1 rounded-lg border border-gray-300 px-2 focus-within:ring-2 focus-within:ring-gray-900">
              <span aria-hidden="true">R$</span>
              <input
                inputMode="decimal"
                placeholder={key === "minPrice"
                  ? min === null ? "0,00" : centsToPrice(min)
                  : max === null ? "Sem limite" : centsToPrice(max)}
                value={values[key]}
                onChange={(e) => onChange({ [key]: e.target.value })}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "price-error" : undefined}
                className="min-w-0 w-full bg-transparent text-base text-gray-950 outline-none"
              />
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id="price-error" role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}
