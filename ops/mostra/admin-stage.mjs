import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../../admin/", import.meta.url));
const resolve = createRequire(root + "package.json").resolve;
const vite = pathToFileURL(resolve("vite"));
const { createServer } = await import(vite);
const local = "http://localhost:4173";
process.env.VITE_API_RUNTIME_URL = "/";
process.env.VITE_STAGE = "true";
const server = await createServer({
  root,
  server: {
    host: "localhost",
    port: 4173,
    strictPort: true,
    cors: false,
    proxy: {
      "^/api/v1/": {
        target: "https://api.mostradigital.com.br",
        changeOrigin: true,
        secure: true,
        bypass(req) {
          if (req.headers.host !== "localhost:4173" ||
              (req.headers.origin && req.headers.origin !== local) ||
              req.headers["sec-fetch-site"] === "cross-site") {
            return false;
          }
        },
        configure(proxy) {
          proxy.on("proxyReq", (outgoing) => {
            outgoing.removeHeader("cookie");
            outgoing.removeHeader("origin");
          });
        },
      },
    },
  },
});
await server.listen();
console.log("Painel local conectado ao stage. Alterações afetam as lojas online.");
server.printUrls();
