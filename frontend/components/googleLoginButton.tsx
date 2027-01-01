import { useEffect, useRef, useState } from "react";
import Script from "next/script";

declare global {
  interface Window {
    google?: any;
  }
}

export const GoogleLoginButton = ({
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
    let lastWidth = 0;
    let initialized = false;
    const renderGoogleButton = () => {
      if (
        !buttonRef.current ||
        !window.google?.accounts?.id ||
        (!scriptReady && attempts < 1)
      ) {
        return false;
      }

      const width = Math.min(400, Math.floor(buttonRef.current.clientWidth));
      if (width < 200) return false;
      if (width === lastWidth) return true;
      if (!initialized) {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: (response: any) => {
            if (response?.credential) onCredential(response.credential);
          },
        });
        initialized = true;
      }
      lastWidth = width;
      buttonRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: "signin_with",
        width,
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
    const observer = new ResizeObserver(() => {
      if (scriptReady || attempts > 0) renderGoogleButton();
    });
    observer.observe(buttonRef.current);

    return () => {
      if (timer) clearInterval(timer);
      observer.disconnect();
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

