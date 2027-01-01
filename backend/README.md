# Amandita Backend

This service is the Spring Boot API for Amandita.

## Stack

- Java 21
- Spring Boot 3.0.0
- Maven
- PostgreSQL

## Local development

Build the backend:

```bash
cd backend
mvn clean package
```

Run locally:

```bash
cd backend
mvn spring-boot:run
```

The API is available at `http://localhost:8080`.

## Docker

This service is built by `docker-compose.yml` as `amandita-api`.

Run the full stack:

```bash
docker compose up --build
```

The backend depends on the `db` service, so use the root Compose file for a complete local environment.

## Notes

- The backend image is built from `backend/Dockerfile`.
- Environment variables are loaded from `.env` when using Docker Compose.
- The application connects to `jdbc:postgresql://db:5432/amandita` in Compose.
- Store checkout payments are reconciled from persisted pending orders when the backend starts and five minutes after each reconciliation run finishes. A failed lookup or a missing payment leaves the order pending for another attempt, including after 24 hours. Webhooks and reconciliation share the same transactional payment update.
- The KIZI plan subscription uses the Mercado Pago Subscriptions API, separately from store sales. Configure `MERCADOPAGO_SUBSCRIPTION_ACCESS_TOKEN` with the Access Token from the subscription app's **Test credentials** while testing, and `MERCADOPAGO_SUBSCRIPTION_WEBHOOK_SECRET` with that app's webhook signature secret. The subscription webhook and checkout return URLs are derived from `MERCADOPAGO_WEBHOOK_URL` and use the same public HTTPS host; the return endpoint redirects to `SAAS_ADMIN_URL`. `notification_url` is sent when each subscription is created. The public HTTPS tunnel must remain reachable for webhook delivery. Do not use production credentials for tests.
- When starting a subscription, the admin enters a billing email in a confirmation dialog; it is sent as `payer_email` to create the subscription. The customer is then redirected to Mercado Pago's hosted checkout to choose or add a payment method, and does not need to authorize a Mercado Pago account with KIZI. For tests, enter the test buyer's email.
- The plan is activated only after an authorized recurring payment is confirmed as `approved` or `processed`; an `authorized` preapproval by itself is not proof of payment. The backend reconciles subscription and payment status every five minutes and when the admin requests a manual sync, so missed webhooks do not permanently leave the plan out of sync.

### Fotos em S3 privado

Use `AWS_S3_MOCK=false`, `AWS_REGION`, `AWS_S3_BUCKETS_PRODUCT` (catálogo e identidade da loja)
e `AWS_S3_BUCKETS_CUSTOMER` (avatares). Configure `APP_PUBLIC_API_URL` com a origem HTTPS pública
da API, sem o sufixo `/api/v1`. Mantenha o bloqueio de acesso público nos buckets.
Somente o backend precisa de credenciais do SDK da AWS para ler, gravar e remover objetos.
Prefira buckets separados para isolar avatares e catálogo. Em desenvolvimento, o Compose usa
`AWS_S3_MOCK=true` por padrão.

A vitrine usa `storeDomain` para carregar imagens de produtos publicados e a identidade da loja.
O painel usa o token do lojista para ver também os produtos pausados. A rota de foto do cliente
exige autenticação do titular ou de um administrador da mesma loja. Não inclua tokens nas URLs.

#### Alternar entre Cloudflare R2 e Amazon S3

As interfaces continuam usando a API. No backend use `AWS_S3_MOCK=false`
e configure as seguintes variáveis no gerenciador de segredos do ambiente.

| Variável | R2 Standard | Amazon S3 |
| --- | --- | --- |
| AWS_S3_ENDPOINT | https://ACCOUNT_ID.r2.cloudflarestorage.com | Remover ou deixar vazia |
| AWS_REGION | auto | Região do bucket, por exemplo us-east-1 |
| AWS_S3_BUCKETS_PRODUCT | Bucket privado de produtos | Bucket privado de produtos |
| AWS_S3_BUCKETS_CUSTOMER | Bucket privado de avatares | Bucket privado de avatares |
| AWS_ACCESS_KEY_ID | ID da chave S3 do R2 | ID da chave IAM ou usar função IAM |
| AWS_SECRET_ACCESS_KEY | Segredo S3 do R2 | Segredo IAM ou usar função IAM |

O endereço do R2 é a origem fornecida pelo painel, sem o nome do bucket.
Use uma credencial de leitura e escrita de objetos limitada aos buckets
do ambiente. Remova credenciais antigas, inclusive AWS_SESSION_TOKEN
e overrides do SDK AWS_ENDPOINT_URL ou AWS_ENDPOINT_URL_S3 se presentes.
Reinicie a API após a mudança. O Compose de desenvolvimento lê o arquivo
.env e mantém o mock por padrão. O overlay local compose.stage.yml
força o mock para isolar os dados.

Para preservar fotos existentes, pause gravações e copie os objetos
mantendo as chaves em profile-images/ e store-images/ antes da troca.
Confira a contagem, o conteúdo e as permissões antes de reabrir gravações.
Mantenha a origem até terminar a validação. A mudança de variáveis por si
só não transfere arquivos.

#### Persistência limitada no Postgres do stage

Na base de testes, aplique uma vez `ops/mostra/stage-media.sql` e defina
`MEDIA_STORAGE=postgres`. O provedor usa a conexão JDBC já instalada. A chave
é composta de bucket lógico e caminho do arquivo. Mantenha os nomes de bucket
estáveis. Não há chaves de nuvem obrigatórias nesse modo. O limite compartilhado
é de 64 MiB de conteúdo, com até 5 MiB por objeto após processamento. Índices,
versões de linhas e o restante da aplicação também ocupam espaço no Neon.

Uma gravação que exceda o limite do arquivo retorna HTTP 413. Se a cota total
ficar cheia, a API responde HTTP 507. A troca de fotos no Postgres participa
da mesma transação da edição do produto. O bloqueio transacional de cota
serializa gravações de mídia. Evite usar este modo em produção com alto volume.

Para voltar ao S3 ou R2 copie os objetos preservando bucket e chave, confira os
arquivos e depois defina `MEDIA_STORAGE=s3` e `AWS_S3_MOCK=false` com as
variáveis do provedor. O valor padrão de MEDIA_STORAGE é s3. O Compose local
usa a implementação em disco quando AWS_S3_MOCK está habilitado.
