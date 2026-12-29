import "../styles/globals.css";
import type { AppProps } from "next/app";
import { FavoritesProvider } from "@/hooks/use-shopping-favorites";
import Footer from "../components/footer";
import { Toaster } from "react-hot-toast";
import ContactFloating from "@/components/contactFloating";
import { Helmet, HelmetProvider } from "react-helmet-async";
import { CartProvider } from "@/hooks/use-shopping-cart";
import AuthProvider from "@/components/Context/authContext";
import { PaginationProvider } from "@/components/Context/paginationContext";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Menu from "@/components/menu";
import Head from "next/head";
import { StoreContext, useStoreState } from "@/hooks/use-store-info";
declare global {
  interface Window {
    // TODO: replace this with a more specific type based on usage
    dataLayer: any[];
  }
}
export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();

  useEffect(() => {
    const handleRouteChange = (url: any, { shallow }: any) => {
      if (url.startsWith("/details")) {
        sessionStorage.setItem("scrollPosition", window.scrollY.toString());
        sessionStorage.setItem("page", window.location.href);
      }
    };

    const handleRouteComplete = (e: any) => {
      let url = window.location.href;
      if (!url.includes("/details")) {
        const scrollPosition = sessionStorage.getItem("scrollPosition");
        const previousPage = sessionStorage.getItem("page");
        if (
          "scrollRestoration" in window.history &&
          scrollPosition &&
          previousPage &&
          previousPage == url
        ) {
          window.history.scrollRestoration = "manual";
          window.scrollTo(0, parseInt(scrollPosition, 10));
          sessionStorage.setItem("page", "");
        }
      }
    };

    router.events.on("routeChangeStart", handleRouteChange);
    router.events.on("routeChangeComplete", handleRouteComplete);

    return () => {
      router.events.off("routeChangeStart", handleRouteChange);
      router.events.off("routeChangeComplete", handleRouteComplete);
    };
  }, [router.events]);
  const { store: storeInfo, status } = useStoreState(pageProps.storeMetadata);
  const [slowStart, setSlowStart] = useState(false);
  useEffect(() => {
    if (status !== "loading") return;
    const timer = window.setTimeout(() => setSlowStart(true), 6000);
    return () => window.clearTimeout(timer);
  }, [status]);
  const isNotFoundPage = router.pathname === "/404";
  useEffect(() => {
    if (!pageProps.unavailable) return;
    // A cold stage API may become available after Next has already returned 503.
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const retry = async () => {
      try {
        const { getStoreInfo } = await import("@/lib/client");
        const response = await getStoreInfo();
        if (active && response.data?.domain === window.location.hostname) {
          router.reload();
          return;
        }
      } catch {
        // Remain on the retry screen.
      }
      if (active) timer = setTimeout(retry, 30000);
    };
    timer = setTimeout(retry, 10000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pageProps.unavailable, router]);
  if (pageProps.unavailable) {
    return (
      <main role="status" className="mx-auto max-w-lg px-5 py-24 text-center">
        <Head>
          <title>Loja temporariamente indisponível</title>
        </Head>
        <h1 className="text-2xl font-semibold">
          A loja está demorando para responder
        </h1>
        <p className="my-4">Aguarde um momento e tente abrir novamente.</p>
        <button
          className="min-h-11 rounded-lg bg-gray-950 px-5 text-white"
          onClick={() => router.reload()}
        >
          Tentar novamente
        </button>
      </main>
    );
  }
  if (!storeInfo && !isNotFoundPage) {
    const loading = status === "loading";
    const missing = status === "missing";
    const store = pageProps.storeMetadata;
    const product = router.pathname === "/details/[id]" && pageProps.id;
    const title = store
      ? `${product ? pageProps.name : store.name} | ${product ? store.name : "Loja online"}`
      : "Loja online";
    const description = product
      ? String(pageProps.description || pageProps.name).slice(0, 150)
      : `Conheça a ${store?.name}, veja produtos, novidades e formas de comprar online.`;
    const canonical = store
      ? `https://${store.domain}/${product ? "details/" + pageProps.id : ""}`
      : null;
    return (
      <>
        <Head>
          <title>{title}</title>
          {canonical && (
            <>
              <meta name="description" content={description} />
              <link rel="canonical" href={canonical} />
              <meta
                property="og:type"
                content={product ? "product" : "website"}
              />
              <meta property="og:title" content={title} />
              <meta property="og:description" content={description} />
              <meta property="og:url" content={canonical} />
            </>
          )}
        </Head>
        <main className="grid min-h-screen place-items-center bg-stone-50 p-6">
          <section className="max-w-md text-center" role="status">
            <h1 className="text-2xl font-semibold text-stone-900">
              {loading
                ? "Abrindo a loja…"
                : missing
                  ? "Loja não encontrada"
                  : "Não foi possível abrir a loja"}
            </h1>
            {loading && slowStart && (
              <p className="my-4 text-stone-600">
                A loja está demorando um pouco para abrir. Você pode aguardar
                aqui sem atualizar a página.
              </p>
            )}
            {!loading && (
              <>
                <p className="my-4 text-stone-600">
                  {missing
                    ? "Confira o endereço ou peça um novo link para quem enviou."
                    : "Confira sua conexão e tente de novo em instantes."}
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-xl bg-stone-900 px-6 py-3 text-white"
                >
                  Tentar novamente
                </button>
              </>
            )}
          </section>
        </main>
      </>
    );
  }
  const isProductPage = router.pathname === "/details/[id]";
  return (
    <>
      <Head>
        <meta
          name="google-site-verification"
          content="mghPEugrbz3VbC_q2WQWAF5h-wZVHYf-7nbbenYIbbI"
        />
        {isNotFoundPage && <title>Página não encontrada | Loja online</title>}
        {isNotFoundPage && <meta name="robots" content="noindex,follow" />}
        {!isNotFoundPage && storeInfo && !isProductPage ? (
          <>
            <title>{`${storeInfo.name} | Loja online`}</title>
            <meta
              name="description"
              content={`Conheça a ${storeInfo.name}, veja produtos, novidades e formas de comprar online.`}
            />
            <link
              rel="canonical"
              href={`https://${storeInfo.domain}${router.asPath.split("?")[0]}`}
            />
            <meta property="og:type" content="website" />
            <meta
              property="og:title"
              content={`${storeInfo.name} | Loja online`}
            />
            <meta
              property="og:description"
              content={`Conheça a ${storeInfo.name}, veja produtos e compre online.`}
            />
            <meta
              property="og:url"
              content={`https://${storeInfo.domain}${router.asPath.split("?")[0]}`}
            />
            {storeInfo.logoUrl ? (
              <meta property="og:image" content={storeInfo.logoUrl} />
            ) : null}
          </>
        ) : null}
        {storeInfo && !isNotFoundPage ? (
          <link
            rel="icon"
            href={
              storeInfo.iconUrl?.match(/^https?:\/\//i)
                ? storeInfo.iconUrl
                : storeInfo.iconUrl
                  ? "/" + storeInfo.iconUrl + ".png"
                  : "/favicon.ico"
            }
          />
        ) : null}
      </Head>
      <StoreContext.Provider value={storeInfo}>
        <HelmetProvider>
          <Helmet>
            <meta
              name="viewport"
              content="width=device-width, initial-scale=1"
            />
            {
              <meta
                http-equiv="Content-Security-Policy"
                content="upgrade-insecure-requests"
              />
            }
          </Helmet>
          <AuthProvider
            publicPage={Boolean(pageProps.storeMetadata) || isNotFoundPage}
          >
            <PaginationProvider>
              <CartProvider>
                <FavoritesProvider>
                  <div>
                    {!isNotFoundPage ? <Menu /> : null}
                    <main>
                      <Component
                        key={
                          pageProps.category &&
                          router.pathname === "/products/[category]"
                            ? pageProps.category
                            : pageProps.id
                        }
                        {...pageProps}
                      />
                      {!isNotFoundPage ? <ContactFloating /> : null}
                      {!isNotFoundPage ? <Footer /> : null}
                    </main>
                  </div>
                </FavoritesProvider>
              </CartProvider>
            </PaginationProvider>
          </AuthProvider>
          <Toaster />
        </HelmetProvider>
      </StoreContext.Provider>
    </>
  );
}
