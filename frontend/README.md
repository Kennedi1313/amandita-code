# Amandita Frontend

This is the public storefront for Amandita, built with Next.js.

## Stack

- Next.js
- React
- Tailwind CSS
- TypeScript

## Local development

Install dependencies:

```bash
cd frontend
npm install
```

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

You can start editing the page by modifying `pages/index.tsx`. The page auto-updates as you edit the file.

[API routes](https://nextjs.org/docs/api-routes/introduction) can be accessed on [http://localhost:3000/api/hello](http://localhost:3000/api/hello). This endpoint can be edited in `pages/api/hello.ts`.

The `pages/api` directory is mapped to `/api/*`. Files in this directory are treated as [API routes](https://nextjs.org/docs/api-routes/introduction) instead of React pages.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Docker

This service is built by `docker-compose.yml` as `amandita-frontend`.

Run the full stack with:

```bash
docker compose up --build
```

The service is available at `http://localhost:3000`.

## Notes

- When running with Docker Compose, the frontend is configured to talk to the backend at `http://amandita-api:8080`.
 - When running with Docker Compose, the frontend is configured to talk to the backend using host-accessible URL `http://localhost:8080`.
- Use the root `docker-compose.yml` to run the full application with the database, backend, admin UI, and storefront.

## Validação no stage

Use Node 24 e `npm ci` para reproduzir o lockfile. A vitrine usa Next.js 16
com Pages Router. `npm run build` usa webpack e `npm run lint` executa
ESLint separadamente. React 18 ainda é usado neste projeto. Planeje testar
o React 19 antes de atualizar o Next.js para a próxima versão principal.
