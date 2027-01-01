import { useState } from "react";
import type { ProductVariation } from "@/types/ProductTypes";

const normalize = (value: string) =>
  value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const rank = (name: string) =>
  normalize(name) === "cor" ? 0 : normalize(name) === "tamanho" ? 1 : 2;

// Older products may have saved color and size in one option.
function attributes(row: ProductVariation): Record<string, string> {
  const entries = Object.entries(row.options || {}).filter(([, value]) =>
    value?.trim(),
  );
  if (entries.length === 1 && normalize(entries[0][0]) === "opcao") {
    const parts = entries[0][1]
      .split(/\s*[/|]\s*/)
      .map((part) => part.replace(/^(cor|tamanho)\s*:\s*/i, "").trim())
      .filter(Boolean);
    if (parts.length === 2) {
      const size = parts.findIndex((part) =>
        /^(\d{1,3}|PP|P|M|G|GG|XG|XGG|XL|XXL)$/i.test(part),
      );
      if (size !== -1) return { Cor: parts[1 - size], Tamanho: parts[size] };
    }
  }
  return Object.fromEntries(entries);
}

export function useVariationChoice(rows: ProductVariation[]) {
  const items = rows.map((row) => ({ row, options: attributes(row) }));
  const keys = Object.keys(items[0]?.options || {}).sort(
    (a, b) => rank(a) - rank(b),
  );
  const structured =
    keys.length > 0 &&
    items.every(
      (item) =>
        Object.keys(item.options).length === keys.length &&
        keys.every((key) => item.options[key]),
    ) &&
    new Set(
      items.map((item) => JSON.stringify(keys.map((key) => item.options[key]))),
    ).size === items.length;
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [single, setSingle] = useState<number | null>(null);
  const available = items.filter((item) => Number(item.row.quantity) > 0);
  const matches = (
    options: Record<string, string>,
    selection: Record<string, string>,
  ) =>
    Object.entries(selection).every(([key, value]) => options[key] === value);
  const selected =
    structured && keys.every((key) => choices[key])
      ? available.find((item) => matches(item.options, choices))?.row
      : available.find((item) => item.row.id === single)?.row;
  const candidates = structured
    ? available.filter((item) => matches(item.options, choices))
    : available;
  const cents = (row: ProductVariation) =>
    Number(String(row.price).replace(/\D/g, "")) *
    (100 - Number(row.promo || 0));
  const preview =
    selected ??
    candidates.reduce<ProductVariation | undefined>(
      (best, item) =>
        !best || cents(item.row) < cents(best) ? item.row : best,
      undefined,
    ) ??
    available[0]?.row ??
    rows[0];
  const groups = structured
    ? keys.map((key, index) => {
        const before = Object.fromEntries(
          keys
            .slice(0, index)
            .filter((k) => choices[k])
            .map((k) => [k, choices[k]]),
        );
        return {
          name: key,
          values: [...new Set(items.map((item) => item.options[key]))]
            .sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }))
            .map((value) => {
              const next = { ...before, [key]: value };
              const possible = available.filter((item) =>
                matches(item.options, next),
              );
              return {
                value,
                active: choices[key] === value,
                disabled: !possible.length,
                choose: () => {
                  if (choices[key] === value) {
                    const remaining = { ...choices };
                    delete remaining[key];
                    setChoices(remaining);
                    return;
                  }
                  const keep = { ...choices, [key]: value };
                  setChoices(
                    possible.some((item) => matches(item.options, keep))
                      ? keep
                      : next,
                  );
                },
              };
            }),
        };
      })
    : [
        {
          name: "Opção",
          values: items.map((item) => ({
            value:
              Object.values(item.options).join(" / ") || String(item.row.id),
            active: single === item.row.id,
            disabled: !Number(item.row.quantity),
            choose: () => setSingle(item.row.id),
          })),
        },
      ];
  return { groups, selected, preview, available: available.length > 0 };
}
