import { useAuth } from "../../components/Context/authContext";
import { toast } from "react-hot-toast";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Script from "next/script";
import Link from "next/link";
import {
  clearGuestCheckoutDraft,
  enableGuestCheckout,
} from "@/lib/guestCheckout";

declare global {
  interface Window {
    google?: any;
  }
}

const safeRedirectPath = (redirect?: string | null) =>
  redirect &&
  !redirect.includes("\\") &&
  redirect.startsWith("/") &&
  !redirect.startsWith("//")
    ? redirect
    : "/account";

const GoogleLoginButton = ({
  onCredential,
}: {
  onCredential: (credential: string) => void;
}) => {
  const buttonRef = useRef<HTMLDivElement | null>(null);
  const [scriptFailed, setScriptFailed] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  useEffect(() => {
    if (!googleClientId || !buttonRef.current) return;

    let attempts = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    const renderGoogleButton = () => {
      if (
        !buttonRef.current ||
        !window.google?.accounts?.id ||
        (!scriptReady && attempts < 1)
      ) {
        return false;
      }

      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response: any) => {
          if (response?.credential) onCredential(response.credential);
        },
      });
      buttonRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: "signin_with",
        width: Math.max((buttonRef.current.offsetWidth || 320) + 2, 240),
        locale: "pt-BR",
      });
      return true;
    };

    if (!renderGoogleButton()) {
      timer = setInterval(() => {
        attempts += 1;
        if (renderGoogleButton() || attempts >= 20) {
          if (timer) clearInterval(timer);
        }
      }, 100);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [googleClientId, onCredential, scriptReady]);
  if (scriptFailed)
    return (
      <p className="rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-500">
        O Google não carregou. Confira sua conexão e recarregue a página.
      </p>
    );
  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        async
        defer
        onError={() => setScriptFailed(true)}
        onLoad={() => setScriptReady(true)}
        onReady={() => setScriptReady(true)}
      />
      <div className="relative flex h-10 w-full items-center justify-center overflow-hidden rounded-xl border border-gray-300 bg-white p-0 transition hover:border-gray-900">
        <div
          ref={buttonRef}
          className="relative -top-px flex h-10 w-full justify-center"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] border border-white"
        />
      </div>
    </>
  );
};

const LoginForm = () => {
  const { loginWithGoogle, login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = safeRedirectPath(searchParams.get("redirect"));
  const isCheckoutFlow = redirectTo === "/checkout";
  const handleGoogleCredential = useCallback(
    (credential: string) => {
      loginWithGoogle(credential)
        .then((res: any) => {
          clearGuestCheckoutDraft();
          const profile = res.data?.customerDTO;
          const address = profile?.addresses?.[0];
          const needsProfile =
            !profile?.phone ||
            !profile?.cpf ||
            !address?.zip ||
            !address?.street ||
            !address?.number ||
            !address?.district ||
            !address?.city ||
            !address?.state;
          router.push(
            needsProfile
              ? `/account?redirect=${encodeURIComponent(redirectTo)}`
              : redirectTo,
          );
        })
        .catch((err: any) =>
          toast.error(
            err.response?.data?.message ||
              "Não foi possível entrar com Google.",
          ),
        );
    },
    [loginWithGoogle, redirectTo, router],
  );
  return (
    <div className="flex w-full flex-col gap-4">
      {isCheckoutFlow && (
        <>
          <Link
            href="/checkout"
            onClick={enableGuestCheckout}
            className="flex min-h-12 w-full items-center justify-center rounded-xl bg-gray-950 px-4 font-semibold text-white transition hover:bg-gray-800"
          >
            Continuar como convidado
          </Link>
          <div className="relative flex items-center py-1" aria-hidden="true">
            <span className="h-px flex-1 bg-gray-200" />
            <span className="px-3 text-xs font-medium uppercase tracking-wider text-gray-400">
              ou entre com sua conta
            </span>
            <span className="h-px flex-1 bg-gray-200" />
          </div>
        </>
      )}
      {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
        <GoogleLoginButton onCredential={handleGoogleCredential} />
      )}
      <form
        className="grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const fields = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          try {
            await login({
              username: String(fields.get("email")).trim(),
              password: fields.get("password"),
            });
            clearGuestCheckoutDraft();
            router.replace(redirectTo);
          } catch (failure: any) {
            setError(
              failure.response
                ? "Não foi possível entrar. Confira o e-mail e a senha desta loja."
                : "Confira sua conexão e tente novamente.",
            );
            setBusy(false);
          }
        }}
      >
        <label className="grid gap-1">
          E-mail
          <input
            type="email"
            required
            name="email"
            autoComplete="username"
            className="w-full min-h-12 rounded-lg border border-gray-400 px-3 text-base"
          />
        </label>
        <div>
          <label htmlFor="password">Senha</label>
          <div className="relative mt-1">
            <input
              id="password"
              type={visible ? "text" : "password"}
              required
              name="password"
              autoComplete="current-password"
              className="w-full min-h-12 rounded-lg border border-gray-400 pl-3 pr-24 text-base"
            />
            <button
              type="button"
              aria-controls="password"
              className="absolute inset-y-0 right-0 px-3 text-sm font-semibold underline"
              onClick={() => setVisible(!visible)}
            >
              {visible ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-800">
            {error}
          </p>
        )}
        <button
          disabled={busy}
          type="submit"
          className="min-h-12 rounded-xl bg-gray-950 text-white font-semibold disabled:opacity-60"
        >
          {busy ? "Entrando…" : "Entrar com e-mail"}
        </button>
      </form>
      <details className="text-sm">
        <summary className="cursor-pointer py-3 font-semibold underline">
          Esqueceu a senha?
        </summary>
        <p>
          Esta loja ainda não envia links de redefinição. Confira as senhas
          salvas no navegador. Nunca compartilhe sua senha.
        </p>
        {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
          <a
            className="inline-flex min-h-11 items-center underline"
            href="https://accounts.google.com/signin/recovery"
          >
            Recuperar acesso à conta Google
          </a>
        )}
      </details>
      <Link
        className="min-h-12 flex items-center justify-center rounded-xl border border-gray-400 font-semibold"
        href={isCheckoutFlow ? "/signup?redirect=/checkout" : "/signup"}
      >
        Criar uma conta
      </Link>
    </div>
  );
};

const Login = () => {
  return (
    <main className="mx-auto mt-16 min-h-[70vh] px-4 py-6 md:container md:mt-28 md:px-6 md:py-12 xl:max-w-screen-xl">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="mx-auto grid w-full max-w-5xl items-center gap-8 md:grid-cols-[1fr_420px]">
          <div className="hidden md:block">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-gray-500">
              Sua conta
            </p>
            <p className="max-w-xl text-4xl font-bold leading-tight text-gray-950">
              Acesse seus pedidos com segurança.
            </p>
            <p className="mt-4 max-w-lg text-lg leading-7 text-gray-600">
              Entre para acompanhar seus pedidos e acessar seus dados salvos.
            </p>
            <div className="mt-8 space-y-4 text-gray-700">
              {[
                "Acompanhe o histórico de compras",
                "Consulte os detalhes e o envio dos pedidos",
                "Seus dados ficam protegidos na sua conta",
              ].map((benefit) => (
                <div key={benefit} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-900 text-sm text-white">
                    ✓
                  </span>
                  <span>{benefit}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-gray-500">
              Acesso seguro
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">
              Entrar na sua conta
            </h1>
            <p className="mt-3 text-gray-600">
              Use a mesma forma de acesso do seu cadastro nesta loja.
            </p>
            <div className="my-7 border-t border-gray-100" />
            <LoginForm />
            <p className="mt-6 text-center text-xs leading-5 text-gray-500">
              Ao entrar, você poderá consultar sua conta e seus pedidos.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
};

export default Login;
