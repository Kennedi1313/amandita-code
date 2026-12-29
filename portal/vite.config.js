import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const portalDirectory = fileURLToPath(new URL(".", import.meta.url));
const repositoryDirectory = resolve(portalDirectory, "..");

const publicEnvironmentKeys = [
  ["VITE_BASE_DOMAIN", "SAAS_BASE_DOMAIN"],
  ["VITE_GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_ID"],
  ["VITE_GOOGLE_ANALYTICS_ID", "GOOGLE_ANALYTICS_ID"],
  ["VITE_POSTHOG_PROJECT_KEY", "POSTHOG_PROJECT_KEY"],
  ["VITE_POSTHOG_HOST", "POSTHOG_HOST"],
];

export default defineConfig(({ mode }) => {
  const portalEnvironment = loadEnv(mode, portalDirectory, "VITE_");
  const repositoryEnvironment = loadEnv(mode, repositoryDirectory, "");
  const define = {};

  for (const [viteKey, repositoryKey] of publicEnvironmentKeys) {
    const value =
      process.env[viteKey]
      || portalEnvironment[viteKey]
      || repositoryEnvironment[viteKey]
      || repositoryEnvironment[repositoryKey]
      || "";

    define[`import.meta.env.${viteKey}`] = JSON.stringify(value);
  }

  return {
    define,
    plugins: [
      react(),
      {
        name: "portal-public-origin",
        transformIndexHtml(html) {
          const domain = JSON.parse(define["import.meta.env.VITE_BASE_DOMAIN"]) || "kizi.com.br";
          if (!/^[a-z0-9.-]+$/i.test(domain)) throw new Error("VITE_BASE_DOMAIN inválido");
          return html.replaceAll("https://kizi.com.br/", "https://" + domain + "/");
        },
      },
    ],
    server: {
      host: "0.0.0.0",
      port: 5174,
    },
    preview: {
      host: "0.0.0.0",
      port: 5174,
    },
  };
});
