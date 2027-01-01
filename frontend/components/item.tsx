import { useShoppingFavorites } from "@/hooks/use-shopping-favorites";
import ProductPhoto from "@/components/productPhoto";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { getProductImageUrl } from "@/lib/productClient";
import {
  BsCart,
  BsCartCheck,
  BsCartCheckFill,
  BsHeart,
  BsHeartFill,
  BsStar,
  BsStarFill,
} from "react-icons/bs";
import Share from "./shareSocial";
import { useShoppingCart } from "@/hooks/use-shopping-cart";
import useStoreInfo from "@/hooks/use-store-info";
import ProductPrice from "./productPrice";

const productBadgeClassName =
  "absolute left-2 top-2 z-20 inline-flex max-w-[calc(100%-3.5rem)] truncate items-center rounded-full px-2.5 py-1 text-md font-semibold leading-4 text-white shadow-sm";

const parseVariationPriceInCents = (price: string) => {
  const numericPrice = price.replace(/[^\d,.-]/g, "");
  const normalized = numericPrice.includes(",")
    ? numericPrice.replace(/\./g, "").replace(",", ".")
    : numericPrice;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
};

interface ItemProps {
  id: string;
  name: string;
  description: string;
  price: string;
  quantity: number;
  profileImageId: string;
  promo: number;
  variations?: {
    id: number;
    price: string;
    quantity: string;
    promo: number;
  }[];
}

export default function Item(props: ItemProps) {
  const {
    favoritesCount,
    addItemToFavorites,
    favoritesDetails,
    removeItem: removeItemFavorites,
  } = useShoppingFavorites();
  const [adding, setAdding] = useState(false);
  const toastId = useRef<string | undefined>(undefined);
  const isInFavorites = () => {
    if (favoritesDetails) {
      return Object.keys(favoritesDetails).includes(String(props.id));
    } else {
      return false;
    }
  };

  const handleOnAddToFavorites = () => {
    setAdding(true);
    addItemToFavorites(props);
    setAdding(false);
    toast.success(`${props.name} adicionado aos favoritos!`, {
      id: toastId.current,
    });
  };

  const storeInfo = useStoreInfo();
  if (!storeInfo) return null;

  const hasVariations = props.variations && props.variations.length > 0;
  const hasPromotionalVariation = Boolean(
    props.variations?.some(
      (variation) =>
        Number(variation.quantity) > 0 && Number(variation.promo) > 0,
    ),
  );
  const totalQuantity = hasVariations
    ? props.variations!.reduce(
        (total, variation) => total + Number(variation.quantity || 0),
        0,
      )
    : props.quantity;
  const variationPrices = hasVariations
    ? props
        .variations!.map((variation) => ({
          ...variation,
          priceInCents: parseVariationPriceInCents(variation.price),
        }))
        .filter((variation) => variation.priceInCents > 0)
    : [];
  const availableVariationPrices = variationPrices.filter(
    (variation) => Number(variation.quantity || 0) > 0,
  );
  const startingVariation = [
    ...(availableVariationPrices.length
      ? availableVariationPrices
      : variationPrices),
  ].sort((first, second) => {
    const firstPrice =
      first.priceInCents * (1 - Number(first.promo || 0) / 100);
    const secondPrice =
      second.priceInCents * (1 - Number(second.promo || 0) / 100);
    return firstPrice - secondPrice;
  })[0];

  return (
    <div className="relative">
      <Link
        href={"/details/" + props.id}
        className="group flex h-full min-w-0 flex-col gap-3 store-card p-2 shadow-sm transition hover:-translate-y-0.5 hover:border-gray-200 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 sm:p-3"
      >
        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#f4f2ef]">
          <ProductPhoto
            src={
              props.profileImageId
                ? getProductImageUrl(props.id, undefined, storeInfo.domain)
                : null
            }
            alt={props.name}
            showLabel
            quality={50}
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1200px) 50vw, 33vw"
          />
        </div>
        <div className="flex min-h-[4.5rem] flex-1 flex-col justify-between gap-2 px-1 pb-1">
          <span className="line-clamp-2 text-sm font-medium leading-5 text-gray-800 sm:text-base">
            {props.name}
          </span>
          {startingVariation ? (
            <div>
              <span className="text-xs font-medium text-gray-500">
                A partir de
              </span>
              <ProductPrice
                price={startingVariation.price}
                promo={Number(startingVariation.promo || 0)}
              />
            </div>
          ) : (
            <ProductPrice
              price={props.price}
              promo={props.promo}
            ></ProductPrice>
          )}
        </div>
      </Link>

      {totalQuantity === 0 && (
        <span
          aria-label="Produto indisponível"
          className={`${productBadgeClassName} bg-rose-600`}
        >
          Esgotado
        </span>
      )}
      {totalQuantity > 0 && hasPromotionalVariation && (
        <span className={`${productBadgeClassName} bg-rose-600`}>
          Em oferta
        </span>
      )}

      <button
        type="button"
        aria-label={`${isInFavorites() ? "Remover dos favoritos" : "Adicionar aos favoritos"}: ${props.name}`}
        aria-pressed={isInFavorites()}
        className="absolute right-2 top-2 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white/95 text-rose-400 shadow-sm backdrop-blur transition hover:scale-105 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900"
        disabled={adding}
        onClick={() => {
          isInFavorites()
            ? removeItemFavorites(props)
            : handleOnAddToFavorites();
        }}
      >
        {isInFavorites() ? (
          <BsHeartFill className="w-5 h-5 text-rose-400"></BsHeartFill>
        ) : (
          <BsHeart className="w-5 h-5 opacity-100 text-rose-400"></BsHeart>
        )}
      </button>

      <Share
        productName={props.name}
        productUrl={"https://" + storeInfo.domain + "/details/" + props.id}
      />

      {totalQuantity > 0 && props.promo > 0 && !hasVariations ? (
        <span className={`${productBadgeClassName} bg-rose-600`}>
          -{props.promo}%
        </span>
      ) : null}
    </div>
  );
}
