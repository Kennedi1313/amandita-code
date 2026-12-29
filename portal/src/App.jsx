import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  enableAnalytics,
  getAnalyticsConsent,
  hasAnalyticsConfigured,
  saveAnalyticsConsent,
  trackAnalytics,
} from "./analytics";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080/api/v1")
  .replace(/\/+$/, "");
const BASE_DOMAIN = import.meta.env.VITE_BASE_DOMAIN || "kizi.com.br";
const ADMIN_URL = import.meta.env.VITE_ADMIN_URL || "http://localhost:4173";
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SUPPORT_WHATSAPP = "5527995074930";
const getSupportUrl = (message) =>
  `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;

const normalizeSubdomain = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

const draftKey = "kizi_store_name";

function readDraft() {
  try {
    const storeName = sessionStorage.getItem(draftKey) || "";
    return { ...initialStore, storeName, subdomain: normalizeSubdomain(storeName) };
  } catch {
    return initialStore;
  }
}

function saveDraft(name) {
  try {
    if (name) sessionStorage.setItem(draftKey, name);
    else sessionStorage.removeItem(draftKey);
  } catch {
    // Cadastro também funciona em navegadores com armazenamento bloqueado.
  }
}

const initialAccount = {
  googleCredential: "",
};

const initialStore = {
  storeName: "",
  subdomain: "",
  whatsapp: "",
};

const friendlyError = (error, fallback) => {
  const message = error?.message || "";

  if (!message || message === "Failed to fetch" || message === "NetworkError when attempting to fetch resource.") {
    return "Não foi possível conectar ao servidor. Confira sua conexão e tente novamente.";
  }

  if (message.toLowerCase().includes("json")) {
    return fallback;
  }

  return message;
};

const readApiResponse = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const highlights = [
  "Grátis para começar",
  "Sem cartão de crédito",
  "Suporte humano no WhatsApp",
];

const workflow = [
  {
    icon: "store",
    title: "Crie sua loja",
    text: "Escolha um nome e um endereço. A estrutura fica pronta em minutos.",
  },
  {
    icon: "box",
    title: "Cadastre seus produtos",
    text: "Adicione fotos, preços e estoque pelo painel, sem precisar programar.",
  },
  {
    icon: "sparkles",
    title: "Comece a vender",
    text: "Compartilhe sua vitrine e receba pedidos pelo WhatsApp ou online.",
  },
];

const resources = [
  {
    icon: "box",
    eyebrow: "Sua vitrine",
    title: "Produtos fáceis de encontrar",
    text: "Adicione fotos, preços e estoque. Atualize seu catálogo pelo painel sempre que precisar.",
  },
  {
    icon: "message",
    eyebrow: "Atendimento e pagamento",
    title: "Venda pelo WhatsApp ou online",
    text: "Receba pedidos pelo WhatsApp ou habilite pagamentos online no plano Completo.",
  },
  {
    icon: "truck",
    eyebrow: "Pedidos e entregas",
    title: "Tudo em ordem até a entrega",
    text: "Acompanhe cada pedido e escolha entre retirada, entrega local ou envio.",
  },
];

const plans = [
  {
    name: "Grátis",
    price: "R$ 0",
    period: "para validar a loja",
    description: "Vitrine simples para começar pelo contato direto.",
    features: [
      "Produtos cadastrados sem limite",
      "Até 10 produtos publicados por vez",
      "Até 5 imagens por produto",
      "Pedidos combinados pelo WhatsApp",
      "Retirada na loja",
    ],
  },
  {
    name: "Completo",
    price: "R$ 49,90",
    period: "por mês",
    description: "Sua loja completa para receber pedidos e vender localmente.",
    features: [
      "Produtos e até 5 imagens por produto",
      "Pagamento online integrado",
      "Entrega local e retirada na loja",
      "Variações de produto completas",
      "Dashboard de vendas e pedidos",
    ],
    featured: true,
  },
];

const questions = [
  {
    title: "Preciso saber tecnologia?",
    text: "Não. A ideia é operar sozinho, sem complicar.",
  },
  {
    title: "Posso começar sem pagamento online?",
    text: "Sim. Use WhatsApp no começo e evolua depois.",
  },
  {
    title: "Como recebo pagamentos online?",
    text: "No plano Completo, conecte sua conta do Mercado Pago. O cliente paga pelo Checkout Pro, com as opções habilitadas na sua conta.",
  },
  {
    title: "Como calculo o frete e envio os pedidos?",
    text: "Conecte o Melhor Envio para calcular opções de frete no checkout. Você também pode oferecer retirada na loja ou entrega local.",
  },
  {
    title: "O suporte é IA ou humano?",
    text: "O suporte é humano e gratuito. Está disponível no WhatsApp.",
  },
  {
    title: "Em quanto tempo minha loja fica pronta?",
    text: "Criando por conta própria, você coloca a estrutura da loja no ar em até 5 minutos. Se preferir, nossa equipe cria de graça em até 1 dia útil.",
  },
  {
    title: "Preciso pagar para começar?",
    text: "Não. Você pode começar no plano grátis e só evoluir quando precisar de recursos de pagamento e entrega.",
  },
];

function App() {
  const isLoginRoute = window.location.pathname.replace(/\/+$/, "") === "/login";
  const [step, setStep] = useState("account");
  const [account, setAccount] = useState(() => ({
    ...initialAccount,
    googleCredential: "",
  }));
  const [store, setStore] = useState(readDraft);
  const [subdomainEdited, setSubdomainEdited] = useState(false);
  const [createdStore, setCreatedStore] = useState(null);
  const [status, setStatus] = useState({ type: "idle", message: "" });
  const [cookiesVisible, setCookiesVisible] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    window.localStorage.removeItem("kizi_google_credential");
  }, []);

  useEffect(() => {
    const isLogin = window.location.pathname.replace(/\/+$/, "") === "/login";
    const title = isLogin
      ? "Criar sua loja grátis com Google | KIZI"
      : "KIZI | Crie sua loja online grátis em até 5 minutos";
    const description = isLogin
      ? "Entre com Google e crie sua loja online grátis. Organize produtos, pedidos e vendas pelo WhatsApp com a KIZI."
      : "Crie sua loja online grátis em até 5 minutos. Cadastre produtos, receba pedidos pelo WhatsApp e organize suas vendas com a KIZI.";
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    document.querySelector('link[rel="canonical"]')?.setAttribute(
      "href",
      `${window.location.origin}${isLogin ? "/login" : "/"}`,
    );
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
    document.querySelector('meta[name="twitter:title"]')?.setAttribute("content", title);
    document.querySelector('meta[name="twitter:description"]')?.setAttribute("content", description);
  }, [isLoginRoute]);

  useEffect(() => {
    if (!hasAnalyticsConfigured()) return;

    const consent = getAnalyticsConsent();
    if (consent === "accepted") {
      enableAnalytics();
    } else if (consent !== "rejected") {
      setCookiesVisible(true);
    }
  }, []);

  const updateAnalyticsConsent = (consent) => {
    saveAnalyticsConsent(consent);
    setCookiesVisible(false);
  };

  const normalizedSubdomain = useMemo(
    () => normalizeSubdomain(store.subdomain || store.storeName),
    [store.subdomain, store.storeName],
  );
  const previewDomain = normalizedSubdomain
    ? `${normalizedSubdomain}.${BASE_DOMAIN}`
    : `sualoja.${BASE_DOMAIN}`;

  const updateStore = (event) => {
    const { name, value } = event.target;

    if (name === "subdomain") {
      setSubdomainEdited(true);
      setStore((current) => ({
        ...current,
        subdomain: value.toLowerCase(),
      }));
      return;
    }

    setStore((current) => {
      const nextStore = {
        ...current,
        [name]: value,
      };

      if (name === "storeName" && !subdomainEdited) {
        nextStore.subdomain = normalizeSubdomain(value);
      }

      return nextStore;
    });
  };

  const createAccountWithGoogle = useCallback(async (credential) => {
    setAccount((current) => ({
      ...current,
      googleCredential: credential,
    }));
    setStatus({ type: "idle", message: "" });
    trackAnalytics("google_sign_in_completed");
    setStep("store");
  }, []);

  const createStore = async (event) => {
    event.preventDefault();
    if (!store.storeName.trim()) {
      setStatus({ type: "error", message: "Digite o nome da sua loja." });
      return;
    }
    if (["api", "admin", "www", "painel", "portal", "app", "boram"].includes(normalizedSubdomain)) {
      setStatus({ type: "error", message: "Este endereço é reservado. Experimente acrescentar o nome da sua cidade." });
      return;
    }
    if (store.whatsapp.trim() && !/^(55)?[1-9]\d{9,10}$/.test(store.whatsapp.replace(/\D/g, ""))) {
      setStatus({ type: "error", message: "Confira o WhatsApp com DDD ou deixe o campo vazio para preencher depois." });
      return;
    }
    if (normalizedSubdomain.length > 63) {
      setStatus({ type: "error", message: "Encurte o endereço para até 63 caracteres." });
      return;
    }
    if (normalizedSubdomain.length < 3) {
      setStatus({ type: "error", message: "Escolha um endereço de loja com pelo menos 3 caracteres." });
      return;
    }
    setStatus({ type: "loading", message: "Montando sua loja..." });
    setCreatedStore(null);

    try {
      if (!account.googleCredential) {
        throw new Error("Entre com Google para criar sua loja.");
      }

      trackAnalytics("begin_store_creation", { plan: "free" });

      const response = await fetch(`${API_URL}/tenants/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerName: "",
          email: "",
          password: "",
          googleCredential: account.googleCredential,
          ...store,
          subdomain: normalizedSubdomain,
        }),
      });
      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Não foi possível criar a loja.");
      }

      if (!data.token || !data.domain) {
        throw new Error("Não conseguimos confirmar o cadastro. Tente entrar pelo painel da loja.");
      }
      saveDraft("");
      setCreatedStore(data);
      trackAnalytics("store_created", { plan: "free" });
      setStep("done");
      setStatus({
        type: "success",
        message: "Loja criada. Você já pode finalizar a configuração no painel.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: friendlyError(error, "Não foi possível criar a loja."),
      });
    }
  };

  const goToAdmin = () => {
    const adminUrl = new URL(createdStore?.adminUrl || ADMIN_URL, window.location.origin);
    adminUrl.searchParams.set("handoff", "1");
    const adminWindow = window.open(adminUrl.toString(), "_blank", "noopener=false");
    if (!adminWindow) {
      window.location.assign(adminUrl.origin);
      return;
    }

    trackAnalytics("admin_handoff_clicked");

    const targetOrigin = adminUrl.origin;
    let attempts = 0;
    const stopHandoff = () => window.clearInterval(intervalId);
    const handleHandoffAccepted = (event) => {
      if (
        event.source === adminWindow &&
        event.origin === targetOrigin &&
        event.data?.type === "MOSTRA_DIGITAL_ADMIN_TOKEN_ACCEPTED"
      ) {
        stopHandoff();
        window.removeEventListener("message", handleHandoffAccepted);
      }
    };

    window.addEventListener("message", handleHandoffAccepted);
    const intervalId = window.setInterval(() => {
      attempts += 1;
      adminWindow.postMessage(
        {
          type: "MOSTRA_DIGITAL_ADMIN_TOKEN",
          token: createdStore.token,
        },
        targetOrigin,
      );
      if (attempts >= 60 || adminWindow.closed) {
        setStatus({ type: "error", message: "A loja foi criada. Se o painel não abriu, entre com a mesma conta do Google." });
        stopHandoff();
        window.removeEventListener("message", handleHandoffAccepted);
      }
    }, 250);
  };

  return (
    isLoginRoute ? (
      <LoginScreen
        onCredential={createAccountWithGoogle}
        onChangeAccount={() => {
          setAccount((current) => ({ ...current, googleCredential: "" }));
          setStatus({ type: "idle", message: "" });
          setStep("account");
        }}
        step={step}
        store={store}
        updateStore={updateStore}
        onSubmit={createStore}
        status={status}
        previewDomain={previewDomain}
        createdStore={createdStore}
        onOpenAdmin={goToAdmin}
        cookiesVisible={cookiesVisible}
        onConsent={updateAnalyticsConsent}
      />
    ) : (
    <main className="page-shell">
      <header className="site-header">
        <nav className="nav" aria-label="Navegação principal">
          <a className="brand" href="#top" aria-label="KIZI, início">
            <img className="brand-mark" src="/logo.png" alt="" />
            <strong>KIZI</strong>
          </a>
          <div className="nav-links">
            <a href="#como-funciona">Como funciona</a>
            <a href="#recursos">Recursos</a>
            <a href="#planos">Planos</a>
          </div>
          <button
            className="mobile-nav-toggle"
            type="button"
            aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <MenuIcon open={mobileMenuOpen} />
          </button>
          <a
            className="button button-small button-primary nav-cta"
            href="/login"
            onClick={() => {
              setMobileMenuOpen(false);
              trackAnalytics("signup_cta_clicked", { placement: "nav" });
            }}
          >
            Criar loja grátis
          </a>
        </nav>
        <div className={`mobile-nav ${mobileMenuOpen ? "is-open" : ""}`} id="mobile-navigation">
          <a href="#como-funciona" onClick={() => setMobileMenuOpen(false)}>Como funciona</a>
          <a href="#recursos" onClick={() => setMobileMenuOpen(false)}>Recursos</a>
          <a href="#planos" onClick={() => setMobileMenuOpen(false)}>Planos</a>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-grid">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" />LOJA ONLINE PARA PEQUENOS NEGÓCIOS</p>
            <h1>Sua loja em um link.</h1>
            <p className="lead">
              Coloque as fotos e os preços dos seus produtos na vitrine.
              Mande o link para seus clientes e receba os pedidos pelo WhatsApp.
            </p>
            <form
              className="store-start"
              onSubmit={(event) => {
                event.preventDefault();
                saveDraft(store.storeName.trim());
                trackAnalytics("signup_cta_clicked", { placement: "hero" });
                window.location.assign("/login");
              }}
            >
              <label htmlFor="draft-name">Como se chama sua loja?</label>
              <div>
                <input
                  id="draft-name"
                  name="storeName"
                  autoComplete="organization"
                  placeholder="Ex. Doces da Bia"
                  value={store.storeName}
                  onChange={updateStore}
                  aria-describedby="draft-preview"
                />
                <button className="button button-primary" type="submit">
                  Criar minha loja grátis
                </button>
              </div>
              <small id="draft-preview" aria-live="polite">
                {normalizedSubdomain
                  ? `Sugestão de link · ${previewDomain}`
                  : "Ainda sem nome? Você pode escolher depois de entrar."}
              </small>
            </form>

            <ul className="highlight-list" aria-label="Vantagens para começar">
              {highlights.map((item) => (
                <li key={item}><CheckIcon />{item}</li>
              ))}
            </ul>

          </div>

          <HeroMerchantImage />
        </div>
        <div className="hero-glow" aria-hidden="true" />
      </section>

      {cookiesVisible && (
        <CookieConsentBanner onConsent={updateAnalyticsConsent} />
      )}

      <section className="section workflow-section" id="como-funciona">
        <div className="section-heading">
          <p className="section-kicker">Do seu jeito, no seu ritmo</p>
          <h2>Comece com o que você já tem.</h2>
          <p>Sem projeto complicado: sua loja começa simples e cresce junto com o seu negócio.</p>
        </div>
        <div className="workflow-showcase">
          <div className="workflow-grid">
            {workflow.map((item, index) => (
              <article className="workflow-card" key={item.title}>
                <span className="workflow-icon"><FeatureIcon name={item.icon} /></span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </article>
            ))}
          </div>
          <ProductMockup />
        </div>
      </section>

      <section className="section features-section" id="recursos">
        <div className="section-heading">
          <p className="section-kicker">Recursos para vender com autonomia</p>
          <h2>Da vitrine ao pedido, sem complicação.</h2>
          <p>Mostre seus produtos, receba pedidos e organize cada venda no seu ritmo.</p>
        </div>
        <div className="bento-grid">
          {resources.map((item, index) => (
            <article className={`bento-card bento-card-${index + 1}`} key={item.title}>
              <div className="bento-card-top">
                <span className="feature-icon"><FeatureIcon name={item.icon} /></span>
              </div>
              <p className="feature-eyebrow">{item.eyebrow}</p>
              <h3>{item.title}</h3>
              <p className="feature-description">{item.text}</p>
              {index === 0 && (
                <div className="channel-preview" aria-hidden="true">
                  <span>Cadastro</span><span>Variações</span><span>Dimensões</span>
                </div>
              )}
              {index === 1 && (
                <div className="channel-preview" aria-hidden="true">
                  <span>WhatsApp</span><span>Pix</span><span>Cartão</span>
                </div>
              )}
              {index === 2 && (
                <div className="shipping-preview" aria-hidden="true">
                  <span>Pedidos</span><span>Retirada</span><span>Entrega</span>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="section plans-section" id="planos">
        <div className="section-heading">
          <p className="section-kicker">Sem surpresa no preço</p>
          <h2>Comece grátis. Cresça quando fizer sentido.</h2>
          <p>Comece sem pagar. Ative o plano Completo quando quiser receber pagamentos online.</p>
        </div>
        <div className="plans-grid">
          {plans.map((plan) => (
            <article className={`plan-card ${plan.featured ? "featured" : ""}`} key={plan.name}>
              <h3>{plan.name}</h3>
              <div className="plan-price">
                <strong>{plan.price}</strong>
                <span>{plan.period}</span>
              </div>
              <p className="plan-description">{plan.description}</p>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}><CheckIcon />{feature}</li>
                ))}
              </ul>
              {plan.featured && (
                <p className="plan-upgrade-note">Você pode começar grátis e ativar este plano depois.</p>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="conversion-section" aria-labelledby="conversion-title">
        <div className="conversion-card">
          <div className="conversion-main">
            <p className="conversion-assisted-kicker">SEM CARTÃO DE CRÉDITO</p>
            <h2 id="conversion-title">Crie você mesmo. Sua loja fica pronta em até 5 minutos.</h2>
            <a className="button button-primary button-large" href="/login" onClick={() => trackAnalytics("signup_cta_clicked", { placement: "conversion_band", plan: "free" })}>
              Criar minha loja grátis
            </a>
          </div>
        </div>
      </section>

      <section className="section faq-section" id="duvidas">
        <div className="section-heading">
          <p className="section-kicker">Dúvidas comuns</p>
          <h2>Respostas simples, sem letras miúdas.</h2>
        </div>
        <div className="faq-grid">
          {questions.map((item) => (
            <details className="faq-item" key={item.title}>
              <summary>{item.title}</summary>
              <p>{item.text}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-invitation">
            <div>
              <p className="footer-kicker">SEM CARTÃO DE CRÉDITO</p>
              <h2>Sua loja online pode começar hoje.</h2>
              <p>Crie sua vitrine grátis e receba pedidos pelo WhatsApp.</p>
            </div>
            <a
              className="button button-primary button-large"
              href="/login"
              onClick={() => trackAnalytics("signup_cta_clicked", { placement: "footer_invitation" })}
            >
              Criar minha loja grátis
            </a>
          </div>
          <div className="footer-main">
            <div className="footer-brand">
              <a className="brand" href="#top" aria-label="KIZI, voltar ao início">
                <img className="brand-mark" src="/logo.png" alt="" />
                <strong>KIZI</strong>
              </a>
              <p>Vitrine, produtos e pedidos em um só lugar. Feito para pequenos negócios.</p>
            </div>
            <nav className="footer-links" aria-label="Navegação do rodapé">
              <a href="#como-funciona">Como funciona</a>
              <a href="#recursos">Recursos</a>
              <a href="#planos">Planos</a>
              <a href="#duvidas">Dúvidas frequentes</a>
              <a
                href={getSupportUrl("Oi! Tenho uma dúvida sobre a KIZI.")}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackAnalytics("support_whatsapp_clicked", { placement: "footer" })}
              >
                Suporte no WhatsApp
              </a>
              <a href="/privacidade.html">Privacidade</a>
              {hasAnalyticsConfigured() && (
                <button className="cookie-preferences" type="button" onClick={() => setCookiesVisible(true)}>
                  Preferências de cookies
                </button>
              )}
            </nav>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} KIZI</span>
            <span>Feito para simplificar as vendas de pequenos negócios.</span>
          </div>
        </div>
      </footer>

    </main>
    )
  );
}

function LoginScreen({ onCredential, onChangeAccount, step, store, updateStore, onSubmit, status, previewDomain, createdStore, onOpenAdmin, cookiesVisible, onConsent }) {
  return (
    <main className="login-page">
      <a className="login-brand" href="/" aria-label="Voltar para a KIZI">
        <img src="/logo.png" alt="" />
        <strong>KIZI</strong>
      </a>
      <section className="login-layout" aria-labelledby="login-title">
        <div className="login-intro">
          <span className="login-overline">SUA LOJA, DO SEU JEITO</span>
          <h1>Seu negócio merece estar online.</h1>
          <p>Monte sua vitrine, organize os pedidos e venda pelo WhatsApp ou online. Comece no seu ritmo.</p>
          <ul className="login-proof-list">
            <li><CheckIcon /> Grátis para começar</li>
            <li><CheckIcon /> Sem cartão de crédito</li>
            <li><CheckIcon /> Pronta em poucos minutos</li>
          </ul>
          <span className="login-accent" aria-hidden="true" />
        </div>
        <div className="login-card">
          {step === "account" ? (
          <>
          <div className="login-card-heading">
            <span className="login-step">PASSO 1 DE 2</span>
            <h2 id="login-title">{store.storeName || "Crie sua loja grátis"}</h2>
            <p>Entre com a conta Google que você quer usar para cuidar da loja. Depois, confirme o nome e o link da vitrine.</p>
          </div>
          <GoogleButton onCredential={onCredential} />
          <div className="login-divider"><span>Já tem uma loja?</span></div>
          <a className="login-back" href={ADMIN_URL}>Entrar no painel da loja</a>
          <p className="login-note">Ao continuar, você concorda com os termos de uso e a política de privacidade da KIZI.</p>
          <a className="login-back" href="/">Voltar para a página inicial</a>
          </>
          ) : step === "store" ? (
            <form className="login-store-form" onSubmit={onSubmit}>
              <div className="login-card-heading">
                <span className="login-step">SUA LOJA · PASSO 2 DE 2</span>
                <h1 id="login-title">Vamos dar nome à sua loja</h1>
                <p>Confira o link antes de criar a loja. Vamos verificar se ele está livre ao concluir.</p>
              </div>
              <button
                type="button"
                className="switch-account"
                disabled={status.type === "loading"}
                onClick={onChangeAccount}
              >
                Trocar conta do Google
              </button>
              <label htmlFor="signup-store-name">Nome da loja
                <input id="signup-store-name" name="storeName" value={store.storeName} onChange={updateStore} placeholder="Maria Modas" autoComplete="organization" required />
              </label>
              <label htmlFor="signup-store-domain">Endereço da loja
                <div className="domain-input">
                  <input id="signup-store-domain" name="subdomain" aria-describedby="address-tip" value={store.subdomain} onChange={updateStore} placeholder="maria-modas" autoCapitalize="none" spellCheck={false} autoComplete="off" required />
                  <span>.{BASE_DOMAIN}</span>
                </div>
              </label>
              <p className="login-note" id="address-tip">
                Digite só a parte antes do ponto, como maria-modas.
                Use de 3 a 63 letras, números ou hífens.
              </p>
              <label htmlFor="signup-store-whatsapp">WhatsApp para contato <span className="optional-label">opcional</span>
                <input id="signup-store-whatsapp" name="whatsapp" value={store.whatsapp} onChange={updateStore} placeholder="(85) 99999-9999" type="tel" inputMode="tel" autoComplete="tel" />
              </label>
              <p className="login-note">
                No plano grátis, os pedidos chegam pelo WhatsApp. Você pode configurar o número no painel antes de vender.
              </p>
              <div className="domain-preview"><span>Endereço da sua loja</span><strong>{previewDomain}</strong></div>
              {status.message && <p className={`form-status ${status.type}`} role={status.type === "error" ? "alert" : "status"}>{status.message}</p>}
              <button className="button button-primary submit-button" type="submit" disabled={status.type === "loading"}>
                {status.type === "loading" ? "Criando sua loja…" : "Criar minha loja grátis"}
              </button>
            </form>
          ) : (
            <div className="login-card-heading">
              <span className="login-step">LOJA CRIADA</span>
              <h2 id="login-title">Sua loja está no ar!</h2>
              <p>{createdStore?.storeName} já tem um endereço. Entre no painel, confira o WhatsApp e cadastre seu primeiro produto.</p>
              <div className="domain-preview"><span>Endereço público</span><strong>{createdStore?.domain}</strong></div>
              <button className="button button-primary submit-button" type="button" onClick={onOpenAdmin}>Ir para o painel da loja</button>
              {status.type === "error" && (
                <p role="alert">{status.message} <a href={createdStore?.adminUrl || ADMIN_URL}>Entrar no painel</a></p>
              )}
            </div>
          )}
        </div>
      </section>
      {cookiesVisible && <CookieConsentBanner onConsent={onConsent} />}
      <p className="login-footer">© {new Date().getFullYear()} KIZI · Feito para pequenos negócios.</p>
    </main>
  );
}

function CookieConsentBanner({ onConsent }) {
  return (
    <aside className="cookie-banner" aria-label="Preferências de cookies">
      <p>
        <span className="cookie-copy-wide">
          Cookies essenciais fazem o portal funcionar. Se permitir, analisamos
          o uso para melhorar a KIZI. Veja{" "}
          <a href="/privacidade.html">Privacidade</a>.
        </span>
        <span className="cookie-copy-compact">
          Cookies essenciais fazem o portal funcionar. Permite analisar o uso
          para melhorar a KIZI?{" "}
          <a href="/privacidade.html">Privacidade</a>.
        </span>
      </p>
      <div className="cookie-actions">
        <button
          className="cookie-reject"
          type="button"
          onClick={() => onConsent("rejected")}
        >
          Só necessários
        </button>
        <button type="button" onClick={() => onConsent("accepted")}>
          Permitir análise
        </button>
      </div>
    </aside>
  );
}

function HeroMerchantImage() {
  return (
    <div className="hero-merchant-visual">
      <img
        src="/login-merchant.jpg"
        alt="Empreendedora preparando pedidos na própria loja."
        width="1536"
        height="1024"
        loading="eager"
        fetchpriority="high"
      />
    </div>
  );
}

function ProductMockup() {
  const barHeights = [30, 46, 37, 64, 48, 76, 56, 88, 65, 79, 58, 96];

  return (
    <div className="product-visual" id="demo" aria-label="Demonstração ilustrativa do painel KIZI">
      <div className="mockup-glow" aria-hidden="true" />
      <div className="mockup-window">
        <div className="browser-bar">
          <div className="browser-dots" aria-hidden="true"><i /><i /><i /></div>
          <span className="browser-address">{new URL(ADMIN_URL, window.location.origin).host}</span>
          <span className="preview-status"><i /> Dados ilustrativos</span>
        </div>
        <div className="mockup-app">
          <aside className="mockup-sidebar" aria-hidden="true">
            <div className="mockup-brand"><img src="/logo.png" alt="" /><strong>KIZI</strong></div>
            <span className="sidebar-label">MENU</span>
            <span className="sidebar-link is-active"><span className="sidebar-glyph">⌂</span>Visão geral</span>
            <span className="sidebar-link"><span className="sidebar-glyph">▧</span>Produtos</span>
            <span className="sidebar-link"><span className="sidebar-glyph">▤</span>Pedidos</span>
            <span className="sidebar-link"><span className="sidebar-glyph">◉</span>Minha loja</span>
            <div className="sidebar-bottom"><span className="avatar">A</span><span>Ana Oliveira<small>Minha loja</small></span></div>
          </aside>
          <div className="mockup-content">
            <div className="mockup-topline">
              <div>
                <span className="mockup-kicker">VISÃO GERAL</span>
                <h2>Bom dia, Ana <span aria-hidden="true">✦</span></h2>
                <p>Acompanhe o que está acontecendo na sua loja.</p>
              </div>
              <span className="store-online"><i /> Loja publicada</span>
            </div>

            <div className="mockup-stats">
              <article><span>Vendas do mês</span><strong>R$ 2.480</strong><small>Resumo de exemplo</small></article>
              <article><span>Pedidos</span><strong>18</strong><small>Em todos os canais</small></article>
              <article><span>Produtos ativos</span><strong>24</strong><small>No seu catálogo</small></article>
            </div>

            <div className="mockup-lower">
              <section className="sales-card">
                <div className="sales-card-heading"><div><span>DESEMPENHO</span><h3>Suas vendas</h3></div><span className="period-select">Este mês⌄</span></div>
                <strong className="sales-total">R$ 2.480,00</strong>
                <div className="sales-chart" aria-hidden="true">
                  {barHeights.map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}
                </div>
                <div className="chart-labels"><span>01 jun</span><span>15 jun</span><span>30 jun</span></div>
              </section>
              <section className="orders-card">
                <div className="sales-card-heading"><div><span>ACOMPANHAMENTO</span><h3>Pedidos</h3></div><span className="orders-count">3</span></div>
                <div className="order-row"><i className="order-dot dot-green" /><span>#1048<small>Pago</small></span><b>R$ 129</b></div>
                <div className="order-row"><i className="order-dot dot-blue" /><span>#1047<small>Em preparo</small></span><b>R$ 84</b></div>
                <div className="order-row"><i className="order-dot dot-gray" /><span>#1046<small>Aguardando</small></span><b>R$ 56</b></div>
              </section>
            </div>
          </div>
        </div>
      </div>
      <div className="mockup-caption"><span className="caption-check"><CheckIcon /></span><span><strong>Simples de administrar</strong><small>Produtos e pedidos em um só painel</small></span></div>
    </div>
  );
}

function FeatureIcon({ name }) {
  const paths = {
    store: <><path d="M3 10h18" /><path d="M5 10v10h14V10" /><path d="m4 10 1.2-6h13.6L20 10" /><path d="M9 20v-6h6v6" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="M3 8v9l9 5 9-5V8" /><path d="M12 13v9" /></>,
    message: <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-2 2v-5.5A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8 11h.01M12 11h.01M16 11h.01" /></>,
    "credit-card": <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></>,
    truck: <><path d="M3 6h11v12H3z" /><path d="M14 10h4l3 3v5h-7" /><circle cx="7.5" cy="18" r="1.5" /><circle cx="17.5" cy="18" r="1.5" /></>,
    sparkles: <><path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" /><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" /></>,
  };

  return (
    <svg className="feature-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name] || paths.sparkles}
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="m4.5 10.5 3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-2 2v-5.5A7.5 7.5 0 1 1 20 11.5Z" />
      <path d="M8 11h.01M12 11h.01M16 11h.01" />
    </svg>
  );
}

function MenuIcon({ open }) {
  return open ? (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

const GoogleButton = ({ onCredential }) => {
  const buttonRef = useRef(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || window.google?.accounts?.id) {
      setScriptReady(Boolean(window.google));
      return;
    }

    const existing = document.querySelector("#google-identity-script");
    const script = existing || document.createElement("script");
    script.id = "google-identity-script";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    const ready = () => {
      setLoadFailed(false);
      setScriptReady(true);
    };
    const failed = () => setLoadFailed(true);
    script.addEventListener("load", ready);
    script.addEventListener("error", failed);
    const timer = window.setTimeout(() => {
      if (!window.google?.accounts?.id) failed();
    }, 15000);
    if (!existing) document.body.appendChild(script);
    return () => {
      window.clearTimeout(timer);
      script.removeEventListener("load", ready);
      script.removeEventListener("error", failed);
    };
  }, []);

  useEffect(() => {
    if (!scriptReady || !GOOGLE_CLIENT_ID || !window.google || !buttonRef.current) {
      return;
    }

    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (response) => {
        if (response?.credential) {
          onCredential(response.credential);
        }
      },
    });

    window.google.accounts.id.renderButton(buttonRef.current, {
      theme: "outline",
      size: "large",
      shape: "rect",
      text: "continue_with",
      logo_alignment: "left",
      width: buttonRef.current.offsetWidth || 360,
      locale: "pt-BR",
    });
  }, [onCredential, scriptReady]);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <p className="google-fallback">
        Google ainda não configurado neste ambiente.
      </p>
    );
  }

  if (loadFailed) {
    return (
      <p role="alert" className="google-fallback">
        O acesso pelo Google não carregou. <a href="/login">Tentar novamente</a>
      </p>
    );
  }

  return <div className="google-button" ref={buttonRef} />;
};

export default App;
