import React from "react";
import { linePrice, priceToCents } from "@/lib/cartPrices";
import { formatCurrency } from "@/lib/utils";

interface PriceProps {
  price: string;
  promo: number;
}

const ProductPrice: React.FC<PriceProps> = ({ price, promo }) => {
  const centsPrice = priceToCents(price);
  const hasPromo = promo > 0;
  const finalPrice = linePrice({ price, promo, quantity: 1 });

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
