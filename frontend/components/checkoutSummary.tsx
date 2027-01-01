import { useState } from "react";
import Link from "next/link";
import { FiChevronDown, FiShoppingBag } from "react-icons/fi";
import { formatCurrency } from "@/lib/utils";
import { getProductImageUrl } from "@/lib/productClient";
import { linePrice } from "@/lib/cartPrices";
import { useShoppingCart } from "@/hooks/use-shopping-cart";
import ProductPhoto from "./productPhoto";

type Props = {
  subtotal: number;
  full: number;
  shipping?: { label: string; fee: number };
  final: boolean;
  estimated: boolean;
};

export default function CheckoutSummary({
  subtotal,
  full,
  shipping,
  final,
  estimated,
}: Props) {
  const { cartDetails, cartCount } = useShoppingCart();
  const [expanded, setExpanded] = useState(false);
  const amount = subtotal + (shipping?.fee ?? 0);
  return (
    <section className="store-card overflow-hidden">
      {!final && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="purchase-summary"
          onClick={() => setExpanded(!expanded)}
          className="flex min-h-14 w-full items-center gap-2 px-4 text-sm lg:hidden"
        >
          <FiShoppingBag aria-hidden />
          <span>Resumo ({cartCount})</span>
          <strong className="ml-auto">{formatCurrency(amount)}</strong>
          <FiChevronDown className={expanded ? "rotate-180" : ""} aria-hidden />
        </button>
      )}
      <div
        id="purchase-summary"
        className={`p-5 sm:p-6 ${final || expanded ? "" : "hidden lg:block"}`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-ink">Resumo do pedido</h2>
          <Link
            href="/cart"
            aria-label="Editar itens do carrinho"
            className="checkout-edit"
          >
            Editar
          </Link>
        </div>
        <ul className="my-5 space-y-4">
          {Object.entries(cartDetails).map(([key, item]) => {
            const variant = item.variationLabel?.trim();
            const name =
              variant && item.name.endsWith(" - " + variant)
                ? item.name.slice(0, -variant.length - 3)
                : item.name;
            return (
              <li key={key} className="flex items-center gap-3 text-sm">
                <div className="relative shrink-0">
                  <ProductPhoto
                    className="h-14 w-14 rounded-xl object-cover"
                    src={
                      item.profileImageId
                        ? getProductImageUrl(item.productId || item.id)
                        : null
                    }
                    alt=""
                    width={56}
                    height={56}
                    unoptimized
                  />
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-xs text-white ring-2 ring-white">
                    <span className="sr-only">Quantidade </span>
                    {item.quantity}
                  </span>
                </div>
                <div className="min-w-0 flex-1 break-words pl-1">
                  <p className="font-medium leading-5">{name}</p>
                  {variant && (
                    <p className="mt-1 text-xs text-muted">{variant}</p>
                  )}
                </div>
                <span className="shrink-0 font-medium tabular-nums">
                  {formatCurrency(linePrice(item))}
                </span>
              </li>
            );
          })}
        </ul>
        <dl className="space-y-3 border-t border-line pt-4 text-sm text-muted">
          <div className="flex justify-between">
            <dt>Produtos</dt>
            <dd>{formatCurrency(full)}</dd>
          </div>
          {full > subtotal && (
            <div className="flex justify-between text-primary">
              <dt>Descontos</dt>
              <dd>− {formatCurrency(full - subtotal)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <dt>{shipping?.label || "Frete"}</dt>
            <dd className="shrink-0">
              {!shipping
                ? "A calcular"
                : shipping.fee
                  ? formatCurrency(shipping.fee)
                  : "Grátis"}
            </dd>
          </div>
          <div className="flex items-center justify-between border-t border-line pt-4 font-semibold text-ink">
            <dt>
              {!shipping ? "Subtotal" : estimated ? "Total estimado" : "Total"}
            </dt>
            <dd className="text-xl tabular-nums" aria-live="polite">
              {formatCurrency(amount)}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
