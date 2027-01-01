import { useAuth } from "../../components/Context/authContext";
import { toast } from "react-hot-toast";
import { useCallback, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GoogleLoginButton } from "@/components/googleLoginButton";
import Link from "next/link";
import { enableGuestCheckout } from "@/lib/guestCheckout";
import useStoreInfo from "@/hooks/use-store-info";
import { FiPackage, FiTruck } from "react-icons/fi";

const safeRedirectPath = (redirect?: string | null) =>
  redirect &&
  !redirect.includes("\\") &&
  redirect.startsWith("/") &&
  !redirect.startsWith("//")
    ? redirect
    : "/account";

const Login = () => {
  const { loginWithGoogle } = useAuth();
  const store = useStoreInfo();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = safeRedirectPath(searchParams.get("redirect"));
  const checkout = redirectTo === "/checkout";
  const [busy, setBusy] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const logo = store?.logoUrl
    ? /^https?:\/\//i.test(store.logoUrl)
      ? store.logoUrl
      : `/${store.logoUrl.replace(/^\/+/, "").replace(/\.png$/i, "")}.png`
    : "";
  const banner = store?.bannerUrl
    ? /^https?:\/\//i.test(store.bannerUrl)
      ? store.bannerUrl
      : `/${store.bannerUrl.replace(/^\/+/, "").replace(/\.png$/i, "")}.png`
    : "";

  const handleGoogleCredential = useCallback(
    async (credential: string) => {
      setBusy(true);
      try {
        await loginWithGoogle(credential);
        router.replace(redirectTo);
      } catch {
        toast.error("Não foi possível entrar com Google. Tente novamente.");
        setBusy(false);
      }
    },
    [loginWithGoogle, redirectTo, router],
  );

  return (
    <main className="mx-auto mt-20 min-h-[70vh] w-full max-w-6xl px-4 py-6 sm:px-6 md:mt-32 md:py-12">
      <div className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-lg shadow-gray-200/50 md:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <section
          className="relative isolate flex min-h-48 flex-col justify-between overflow-hidden bg-[#26372e] p-6 text-white sm:p-8 md:min-h-[500px] md:p-10"
          style={{
            backgroundImage: "radial-gradient(ellipse at 90% 0%, #758e73 0%, transparent 48%), linear-gradient(140deg, #1d3028, #405745)",
          }}
        >
          {banner && !bannerFailed && (
            // Store-provided artwork, with the gradient retained as a fallback.
            <img src={banner} alt="" onError={() => setBannerFailed(true)}
              className="absolute inset-0 -z-20 h-full w-full object-cover" />
          )}
          {(!banner || bannerFailed) && (
            <svg aria-hidden="true" viewBox="0 0 320 320"
              className="absolute -right-20 -top-24 -z-10 w-80 text-white/15 md:w-[440px]">
              {[55, 76, 97, 118, 139, 160].map((radius) => (
                <circle key={radius} cx="160" cy="160" r={radius}
                  fill="none" stroke="currentColor" strokeWidth="1" />
              ))}
            </svg>
          )}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/20 to-black/10" />
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-white/30 bg-white/15 text-lg font-bold backdrop-blur">
              {logo && !logoFailed ? (
                <img src={logo} alt="" onError={() => setLogoFailed(true)} className="h-full w-full object-contain" />
              ) : (store?.name || "L").charAt(0).toLocaleUpperCase("pt-BR")}
            </span>
            <span className="font-semibold tracking-wide">{store?.name || "Sua loja"}</span>
          </div>
          <div className="mt-8">
            <h2 className="max-w-md text-2xl font-bold leading-tight tracking-tight sm:text-3xl md:text-4xl">
              Seus pedidos em um só lugar.
            </h2>
            <div className="mt-5 hidden flex-wrap gap-3 text-sm md:flex">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-2 backdrop-blur">
                <FiPackage aria-hidden /> Histórico de compras
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-2 backdrop-blur">
                <FiTruck aria-hidden /> Acompanhamento
              </span>
            </div>
          </div>
        </section>
        <section className="flex min-w-0 flex-col justify-center p-6 sm:p-8 md:p-9">
          <h1 className="text-3xl font-bold tracking-tight text-gray-950">Entrar na loja</h1>
          <div className="mt-6 flex flex-col gap-4">
          {busy ? (
            <p role="status" className="text-sm text-gray-600">Entrando…</p>
          ) : process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? (
            <GoogleLoginButton onCredential={handleGoogleCredential} />
          ) : (
            <p role="status" className="text-sm text-gray-600">A entrada com Google está indisponível no momento.</p>
          )}
          <div className="flex items-center gap-3 text-xs text-gray-500" aria-hidden="true">
            <span className="h-px flex-1 bg-gray-200" /> ou <span className="h-px flex-1 bg-gray-200" />
          </div>
          <Link
            href={checkout ? "/checkout" : "/"}
            onClick={checkout ? enableGuestCheckout : undefined}
            className="flex min-h-12 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 font-semibold text-gray-900 transition hover:border-gray-900 hover:bg-gray-50"
          >
            {checkout ? "Continuar como convidado" : "Continuar sem entrar"}
          </Link>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Login;
