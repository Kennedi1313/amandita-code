import React from "react";
import { linePrice, priceToCents } from "@/lib/cartPrices";
import { formatCurrency } from "@/lib/utils";

interface PriceProps {
  price: string;
  promo: number;
  featured?: boolean;
}

const ProductPrice: React.FC<PriceProps> = ({ price, promo, featured }) => {
  const centsPrice = priceToCents(price);
  const hasPromo = promo > 0;
  const finalPrice = linePrice({ price, promo, quantity: 1 });

  if (featured) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <strong className="text-lg font-semibold leading-6 text-ink lg:text-xl">
          {formatCurrency(finalPrice)}
        </strong>
        {hasPromo && (
          <>
            <del className="text-sm text-muted">{formatCurrency(centsPrice)}</del>
            <span className="rounded-md bg-green-50 px-2 py-1 text-xs font-semibold text-primary">
              −{promo}%
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="text-md font-normal text-gray-800 font-semibold">
        {hasPromo ? (
          <div className="flex flex-col">
            <span className="line-through text-xs text-red-600 font-normal">
              {formatCurrency(centsPrice)}
            </span>
            <span>{formatCurrency(finalPrice)}</span>
          </div>
        ) : (
          <span>{formatCurrency(centsPrice)}</span>
        )}
      </div>
    </div>
  );
};

export default ProductPrice;
