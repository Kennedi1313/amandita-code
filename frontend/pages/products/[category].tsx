import { FiChevronDown } from "react-icons/fi";
import PriceSliders from "@/components/priceSliders";
import { priceError, priceToCents } from "@/lib/priceFilter";
import { formatCurrency } from "@/lib/utils";
import { useCallback, useRef, useEffect, useMemo, useState } from "react";
import Item from "../../components/item";
import Pagination from "@/components/pagination";
import { usePagination } from "@/components/Context/paginationContext";
import { HomeProps, Product } from "@/types/ProductTypes";
import { getProductsByCategory } from "@/lib/productClient";
import Loading from "@/components/loading";
import Head from "next/head";
import Link from "next/link";
import useStoreInfo from "@/hooks/use-store-info";

const PAGE_SIZE = 8;
const PROMO_PAGE_SIZE = 50;
type ProductFilters = {
  promo: boolean;
  minPrice: string;
  maxPrice: string;
  sort: string;
};

const DEFAULT_FILTERS: ProductFilters = {
  promo: false,
  minPrice: "",
  maxPrice: "",
  sort: "newest",
};

const hasFilters = (filters: ProductFilters) =>
  Boolean(
    filters.promo ||
    filters.minPrice ||
    filters.maxPrice ||
    filters.sort !== DEFAULT_FILTERS.sort,
  );

function CategoryFilters({
  filters,
  onApply,
}: {
  filters: ProductFilters;
  onApply: (next: ProductFilters) => void;
}) {
  const [draft, setDraft] = useState(filters);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const error = priceError(draft.minPrice, draft.maxPrice);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 border-y border-gray-200 py-3 text-sm text-gray-900">
      <div
        ref={container}
        className="relative"
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            setOpen(false);
            trigger.current?.focus();
          }
        }}
        onBlur={(event) => {
          if (
            event.relatedTarget &&
            !event.currentTarget.contains(event.relatedTarget)
          )
            setOpen(false);
        }}
      >
        <button
          type="button"
          ref={trigger}
          aria-expanded={open}
          className="inline-flex h-11 items-center gap-3 rounded-lg border border-gray-300 bg-white px-4 font-medium hover:border-gray-800"
          onClick={() => {
            setDraft(filters);
            setOpen(!open);
          }}
        >
          Preço{" "}
          <FiChevronDown aria-hidden className={open ? "rotate-180" : ""} />
        </button>
        {open && (
          <form
            className="absolute left-0 top-full z-30 mt-2 w-[min(21rem,calc(100vw-2rem))] rounded-xl border border-gray-200 bg-white p-5 shadow-xl"
            onSubmit={(event) => {
              event.preventDefault();
              if (!error) onApply(draft);
            }}
          >
            <PriceSliders
              values={draft}
              onChange={(change) => setDraft({ ...draft, ...change })}
              error={error}
            />
            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                className="h-11 underline underline-offset-4"
                onClick={() =>
                  onApply({ ...filters, minPrice: "", maxPrice: "" })
                }
              >
                Limpar preço
              </button>
              <button
                type="submit"
                disabled={Boolean(error)}
                className="h-11 rounded-lg bg-gray-950 px-5 font-semibold text-white disabled:opacity-50"
              >
                Aplicar
              </button>
            </div>
          </form>
        )}
      </div>
      <label className="inline-flex h-11 cursor-pointer items-center gap-2 px-1 font-medium">
        <input
          type="checkbox"
          checked={filters.promo}
          onChange={(event) =>
            onApply({ ...filters, promo: event.target.checked })
          }
          className="h-4 w-4 accent-gray-950"
        />
        Em promoção
      </label>
      <label className="flex h-11 w-full items-center justify-between gap-3 whitespace-nowrap sm:ml-auto sm:w-auto">
        Ordenar por
        <select
          value={filters.sort}
          onChange={(event) =>
            onApply({ ...filters, sort: event.target.value })
          }
          className="h-11 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 font-medium sm:min-w-44"
        >
          <option value="newest">Mais recentes</option>
          <option value="price_asc">Menor preço</option>
          <option value="price_desc">Maior preço</option>
          <option value="name">Nome</option>
        </select>
      </label>
    </div>
  );
}

export default function Home({ products, category, itemsCount }: HomeProps) {
  const [productList, setProductList] = useState<Product[]>(products);
  const [productListSize, setProductListSize] = useState<number>(itemsCount);
  const { currentPage, setCurrentPage } = usePagination();
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const storeInfo = useStoreInfo();
  const isPromotionsPage = category === "promo";
  const categoryInfo = storeInfo?.categories.find(
    (item) =>
      item.path.split("/").filter(Boolean).pop()?.toLowerCase() ===
      category.toLowerCase(),
  );
  const readableCategory = category
    .split(/[-_\s]+/)
    .map((word) => word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1))
    .join(" ");
  const pageTitle = isPromotionsPage
    ? "Ofertas"
    : categoryInfo?.name || readableCategory;
  const categoryTrail = useMemo(() => {
    const trail = [];
    let current = categoryInfo;
    while (current) {
      trail.unshift(current);
      const parentId = current.parentId;
      if (!parentId) break;
      current = storeInfo?.categories?.find((item) => item.id === parentId);
    }
    return trail;
  }, [categoryInfo, storeInfo?.categories]);

  useEffect(() => {
    setAppliedFilters(DEFAULT_FILTERS);
    setCurrentPage(0);
  }, [category, setCurrentPage]);

  const latestRequest = useRef<symbol | null>(null);
  const fetchProducts = useCallback(async () => {
    const request = Symbol();
    latestRequest.current = request;
    setLoading(true);
    setLoadError(false);
    try {
      const data = await getProductsByCategory(
        category,
        currentPage,
        undefined,
        {
          promo: appliedFilters.promo,
          minPrice: priceToCents(appliedFilters.minPrice),
          maxPrice: priceToCents(appliedFilters.maxPrice),
          sort: appliedFilters.sort,
        },
      );
      if (request !== latestRequest.current) return;
      setProductList(
        isPromotionsPage
          ? data.content.slice(
              currentPage * PROMO_PAGE_SIZE,
              (currentPage + 1) * PROMO_PAGE_SIZE,
            )
          : data.content,
      );
      setProductListSize(data.totalElements);
    } catch {
      if (request === latestRequest.current) setLoadError(true);
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [category, currentPage, appliedFilters, isPromotionsPage]);

  useEffect(() => {
    fetchProducts();
    return () => {
      latestRequest.current = null;
    };
  }, [fetchProducts]);

  const hasAppliedFilters = hasFilters(appliedFilters);

  const low = priceToCents(appliedFilters.minPrice);
  const high = priceToCents(appliedFilters.maxPrice);
  const activeLabels = [
    low !== null && `A partir de ${formatCurrency(low)}`,
    high !== null && `Até ${formatCurrency(high)}`,
    appliedFilters.promo && "Em promoção",
    appliedFilters.sort === "price_asc" && "Menor preço",
    appliedFilters.sort === "price_desc" && "Maior preço",
    appliedFilters.sort === "name" && "Nome",
  ].filter(Boolean);

  const applyFilters = (next: ProductFilters) => {
    setCurrentPage(0);
    setAppliedFilters(next);
  };

  const clearFilters = () => {
    setAppliedFilters(DEFAULT_FILTERS);
    setCurrentPage(0);
  };

  const renderCategoryPage = () => (
    <main className="mx-auto mt-20 min-h-[60vh] max-w-7xl px-4 py-6 sm:px-6 md:mt-40 md:py-10 lg:px-8">
      <Head>
        <title>
          {pageTitle} | {storeInfo?.name || "Loja"}
        </title>
        <meta
          name="description"
          content={`Confira ${pageTitle.toLocaleLowerCase("pt-BR")} na loja ${
            storeInfo?.name || "online"
          }.`}
        />
      </Head>
      <nav aria-label="Breadcrumb" className="mb-5 text-sm text-gray-500">
        <Link href="/" className="hover:text-gray-900">
          Início
        </Link>
        {categoryTrail.length > 0 ? (
          categoryTrail.map((item, index) => (
            <span key={item.id}>
              <span aria-hidden="true" className="mx-2">
                /
              </span>
              {index < categoryTrail.length - 1 ? (
                <Link href={item.path} className="hover:text-gray-900">
                  {item.name}
                </Link>
              ) : (
                <span aria-current="page">{item.name}</span>
              )}
            </span>
          ))
        ) : (
          <>
            <span aria-hidden="true" className="mx-2">
              /
            </span>
            <span aria-current="page">{pageTitle}</span>
          </>
        )}
      </nav>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-gray-500">
            {isPromotionsPage ? "Oportunidades" : "Explore a coleção"}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-gray-950 sm:text-4xl">
            {pageTitle}
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {productListSize}{" "}
            {productListSize === 1
              ? "produto disponível"
              : "produtos disponíveis"}
          </p>
        </div>
      </header>
      {!isPromotionsPage && (
        <CategoryFilters filters={appliedFilters} onApply={applyFilters} />
      )}
      {!isPromotionsPage && activeLabels.length > 0 && (
        <p className="mb-4 text-sm text-gray-700" role="status">
          {activeLabels.join(" · ")}
          {productListSize > 0 && (
            <button
              type="button"
              className="ml-3 min-h-11 underline underline-offset-4"
              onClick={clearFilters}
            >
              Limpar filtros
            </button>
          )}
        </p>
      )}
      {loadError ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-semibold">
            Não foi possível carregar os produtos.
          </p>
          <button
            type="button"
            onClick={fetchProducts}
            className="mt-3 font-semibold underline underline-offset-2"
          >
            Tentar novamente
          </button>
        </div>
      ) : productListSize > 0 ? (
        <>
          <div className="grid grid-cols-2 content-start gap-3 sm:gap-5 lg:grid-cols-4">
            {productList.map((item) => (
              <Item
                key={item.id}
                id={item.id}
                name={item.name}
                price={item.price}
                description={item.description}
                quantity={item.quantity}
                promo={item.promo}
                profileImageId={item.profileImageId}
                variations={item.variations}
              />
            ))}
          </div>
          <Pagination
            className="pagination-bar"
            currentPage={currentPage}
            totalCount={productListSize}
            pageSize={category !== "promo" ? PAGE_SIZE : PROMO_PAGE_SIZE}
            onPageChange={(page: number) => setCurrentPage(page)}
          />
        </>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-gray-50 px-5 py-10 text-center">
          <p className="text-lg font-semibold text-gray-900">
            {isPromotionsPage
              ? "Nenhuma oferta ativa no momento"
              : hasAppliedFilters
                ? "Nenhum produto com esses filtros"
                : "Ainda não há produtos nesta categoria"}
          </p>
          <p className="mt-2 text-sm text-gray-600">
            {hasAppliedFilters
              ? "Altere os filtros ou limpe para ver outros produtos."
              : "Volte em breve para conferir as novidades."}
          </p>
          {hasAppliedFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-gray-950 px-4 text-sm font-semibold text-white"
            >
              Limpar filtros
            </button>
          )}
          {!hasAppliedFilters && !isPromotionsPage && (
            <Link
              href="/"
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-gray-950 px-4 text-sm font-semibold text-white"
            >
              Ver destaques da loja
            </Link>
          )}
        </div>
      )}
    </main>
  );

  return (
    <div className="relative">
      {loading ? (
        <Loading
          label={`Carregando ${pageTitle.toLocaleLowerCase("pt-BR")}...`}
        />
      ) : (
        renderCategoryPage()
      )}
    </div>
  );
}

export async function getStaticPaths() {
  return { paths: [], fallback: "blocking" };
}

export const getStaticProps = async ({
  params,
}: {
  params: { category: string };
}) => {
  const { category } = params;
  try {
    //const data = await getProductsByCategoryNoStore(category, 0);
    return { props: { products: [], category, itemsCount: 0 } };
  } catch (err) {
    return { props: { products: [], category, itemsCount: 0 } };
  }
};
