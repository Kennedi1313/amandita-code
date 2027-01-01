# Deploy de staging na VPS

O workflow `.github/workflows/staging.yml` valida backend e frontends em pushes e pull requests. O job de deploy só roda em push quando a variável `STAGING_DEPLOY_ENABLED` estiver como `true`.

O deploy envia o código do commit ao servidor por SSH e executa `docker compose up --build`. Não envia o `.env`, não publica imagens em registry e não executa `docker compose down -v`; o volume do Postgres é preservado.

## 1. Preparar a VPS

- Instale Docker Engine com o plugin Docker Compose v2, `curl` e `tar`.
- Crie um usuário de deploy com chave SSH dedicada e acesso ao Docker.
- Crie um diretório estável para o checkout, por exemplo `/opt/kizi-staging`.
- Configure nesse diretório um `.env` fora do Git. Use `POSTGRES_PASSWORD` forte, com pelo menos 24 caracteres, `PLATFORM_ADMIN_ACCESS_TOKEN` aleatório com pelo menos 32 caracteres, e `MERCADOPAGO_SANDBOX=true`.
- Configure as URLs públicas HTTPS de staging para API, painel, portal e vitrine; configure também `SAAS_BASE_DOMAIN`, `GOOGLE_CLIENT_ID` e as origens CORS.
- Configure as credenciais de sandbox do Mercado Pago. Mantenha tokens e segredos apenas no `.env` da VPS.
- Instale um proxy HTTPS no host (Caddy/Nginx) e roteie os domínios para os serviços locais: API `127.0.0.1:8080`, admin `127.0.0.1:4173`, platform-admin `127.0.0.1:4174`, vitrine `127.0.0.1:3000`, portal `127.0.0.1:5174`. Restrinja o host do platform-admin por VPN, allowlist de IP ou autenticação no proxy. Configure DNS e certificado TLS, incluindo wildcard para os subdomínios das lojas.

O workflow não configura DNS, TLS ou o proxy reverso, pois esses passos dependem do domínio e do provedor escolhidos.

## 2. Configurar GitHub Actions

Em **Settings → Environments**, crie o ambiente `staging`. Adicione nele estes *secrets*:

- `VPS_HOST`: IP ou hostname da VPS.
- `VPS_USER`: usuário SSH de deploy.
- `VPS_SSH_PRIVATE_KEY`: chave privada dedicada à automação.
- `VPS_KNOWN_HOSTS`: linha de `known_hosts` da VPS, obtida e conferida por um canal confiável.
- `VPS_APP_DIR`: caminho absoluto do diretório, como `/opt/kizi-staging`.
- `VPS_SSH_PORT`: opcional; padrão `22`.

Em **Settings → Secrets and variables → Actions → Variables**, defina `STAGING_DEPLOY_ENABLED=true`.

Adicione a chave pública correspondente a `VPS_SSH_PRIVATE_KEY` em `~/.ssh/authorized_keys` do usuário de deploy. Não use a chave SSH pessoal.

## 3. Acionar

Depois de configurar variáveis e secrets, um push para `mega-pr-mvp-safety-pass` ou `main` roda validações; com o deploy habilitado, também publica em staging. O job exige que os testes e builds passem antes de conectar à VPS. O `workflow_dispatch` permite execução manual depois que o workflow estiver disponível na branch padrão.

O script faz verificações HTTP locais dos cinco serviços depois da subida. A URL pública, certificado, login Google, pagamentos de sandbox e webhooks devem ser conferidos no navegador após o deploy.

O PostgreSQL local permanece na versão 14 para preservar o volume existente. Essa versão saiu de suporte em 12 de novembro de 2026. Não use essa configuração de banco em produção: antes do lançamento, migre o banco da VPS para uma versão suportada e valide backup e restauração. Veja [`PRODUCTION-READINESS.md`](PRODUCTION-READINESS.md).

## Conferir duas lojas pela internet

Use o domínio base para o portal, `admin` para o painel, `api` para a API e
`*.` seguido do domínio base para as vitrines. Configure HTTPS para o domínio
base e para o wildcard. O painel da plataforma deve continuar privado.

Antes do build, configure as URLs públicas no ambiente do Compose. Exemplo
com um domínio fictício que deve ser substituído em todas as linhas:

```dotenv
SAAS_BASE_DOMAIN=ensaio.example.org
PORTAL_PUBLIC_URL=https://ensaio.example.org
SAAS_ADMIN_URL=https://admin.ensaio.example.org
APP_PUBLIC_API_URL=https://api.ensaio.example.org
APP_PUBLIC_API_V1_URL=https://api.ensaio.example.org/api/v1
CORS_ALLOWED_ORIGINS=https://ensaio.example.org,https://*.ensaio.example.org
```

Cadastre as origens exatas do login Google e as URLs de retorno e webhooks
nos provedores de cada integração. Mantenha o banco, as chaves e o armazenamento
de arquivos separados por ambiente. Ao trocar URLs ou o ID do Google, refaça
o build das interfaces, pois esses valores entram nos arquivos JavaScript.

Crie duas lojas de teste com nomes e produtos diferentes. De fora da rede
do servidor, use Node 22 ou posterior e informe os dois subdomínios:

```sh
node ops/check-stage.mjs ensaio.example.org doces-da-bia flores-da-ana
```

O teste exige HTTPS sem redirecionamento na raiz dos quatro sites e alterna
as consultas à API entre as duas lojas para conferir domínio e origem CORS.
Confira também o catálogo no navegador, faça um pedido em cada vitrine e
verifique se cada painel mostra somente seus próprios pedidos.

## Stage remoto da Mostra Digital

O stage remoto usa a branch `mostra-stage` com deploy manual no Render.
O Compose continua disponível para desenvolvimento e para a futura VPS.
O arquivo `compose.stage.yml` é uma alternativa local isolada e não faz
parte da publicação remota. O Mac pode ficar desligado.

| Serviço Render | Pasta | Execução |
| --- | --- | --- |
| mostradigital-portal | portal | Static, npm ci e npm run build, dist |
| mostradigital-admin | admin | Static, npm ci e npm run build, dist |
| mostradigital-frontend | frontend | Node 24, npm ci e npm run build, npm start |
| mostradigital-api | backend | Dockerfile, porta 10000, /actuator/health |

A API usa o projeto Neon `mostradigital-stage`, banco `mostra`, com TLS.
Mantenha credenciais somente nas variáveis do serviço. O banco é isolado,
mas o nome dos buckets S3 vem da configuração da API. Antes de ativar
credenciais AWS, confirme o ambiente, o escopo de acesso e o orçamento.

O navegador usa https://api.mostradigital.com.br/api/v1 na vitrine.
Para o SSR, NEXT_PUBLIC_API_BUILD_URL aponta diretamente para
https://mostradigital-api.onrender.com/api/v1. O painel recebe a URL da API
sem o sufixo de versão. Recompile as interfaces após mudar variáveis públicas.
Para o login Google, registre as origens HTTPS do portal e do painel e as
origens das vitrines que ofereçam esse login.

Teste as regras com `node --test ops/mostra/router.test.mjs`. Após ativar
o roteamento, execute `node ops/check-stage.mjs mostradigital.com.br amandita setedoces`.
Confira o login, o produto e o pedido em cada conta. Use somente dados
fictícios. Os serviços gratuitos do Render compartilham a cota da conta
e podem demorar a responder após períodos de inatividade.

### Validação das lojas de demonstração

Execute `node ops/mostra/check-e2e.mjs` na raiz. O teste lê o arquivo
local privado `.env.mostra-test.json` com uma lista de objetos contendo
`subdomain`, `email` e `password`. Não publique o arquivo. A verificação
usa login, catálogo, detalhes renderizados, acesso cruzado e cotações.
Não cria pedidos nem altera planos.

- Amandita usa FREE. Revise o carrinho e confira o resumo no link do
  WhatsApp. A entrega e o pagamento são combinados com a loja.
- Sete Doces usa COMPLETE de demonstração, sem assinatura cobrada.
  Confira retirada sem CEP e entrega a partir do CEP fictício de teste
  01001-000. Até 5 km a taxa é R$ 7, até 15 km é R$ 12 e a partir de
  R$ 100 o frete dentro da área é grátis. Use 20040-002 fora da área.
  Sem Mercado Pago conectado, confira o link do WhatsApp sem enviá-lo.

A aprovação desse teste não certifica upload S3, pagamento, emissão de
etiquetas, login social ou confirmação de pedido. Valide esses fluxos
separadamente com contas e credenciais de teste antes de abrir as vendas.

### Pagamento no Sandbox e conferência do estoque

Na Sete Doces, use uma conta de vendedor de teste conectada à aplicação
Checkout Pro. Em uma sessão separada, use o comprador de teste. Confirme
o indicador Sandbox antes de usar o saldo fictício. Para a assinatura,
informe o e-mail do comprador de teste no painel. O plano consulta o
Mercado Pago ao abrir. A API também reconcilia assinaturas a cada cinco
minutos enquanto o serviço estiver ativo.

Para conferir a compra de uma caixa de R$ 24 com retirada, execute
`MOSTRA_SALE_ID=1 MOSTRA_STOCK_BEFORE=10 node ops/mostra/check-e2e.mjs`.
Ajuste os valores para o pedido e estoque da execução. O teste pressupõe
que a venda ainda aparece no resumo recente, o estoque não mudou desde
a compra e o período pago ainda está em vigor. Ele não inicia pagamentos.

### Armazenamento privado do stage

O bucket vazio `mostradigital-stage-media-7e49d3` fica em `us-east-1`.
A política em `ops/mostra/s3-stage-policy.json` limita as ações aos objetos
de imagem do stage por HTTPS. A política não concede administração do
bucket nem acesso a outros serviços. Só vincule credenciais ao backend
após confirmar cobertura de custos para armazenamento e requisições.

### Painel local com dados de stage

Com as dependências de admin instaladas, rode `node ops/mostra/admin-stage.mjs`
na raiz e abra http://localhost:4173. Use as credenciais de stage. As alterações
feitas pelo painel atingem o banco online. O processo escuta só em localhost
e encaminha chamadas da API pelo servidor local do Vite. Feche com Ctrl+C.
O Compose tradicional continua usando o banco local separado.

### Fotos de demonstração sem cartão

O stage da Mostra usa `MEDIA_STORAGE=postgres` e `AWS_S3_MOCK=false` desde
a migração de dezembro de 2026. As fotos ficam na tabela stage_media do Neon.
A criação está em `ops/mostra/stage-media.sql`. Veja backend/README.md para
os limites e para alternar o provedor.

O modo antigo usava `MEDIA_STORAGE=s3` com `AWS_S3_MOCK=true` na API do Render. Os arquivos
ficam no disco temporário do serviço, e os identificadores no Postgres.
Após reinício, suspensão ou publicação, a referência pode continuar no
catálogo mesmo sem o arquivo. Esse modo não é adequado a lojas reais.

Execute `node ops/mostra/demo-photos.mjs` na raiz para enviar as duas
imagens de exemplo a produtos sem foto e conferir a capa, a galeria,
a leitura autenticada e o isolamento. O script guarda os IDs gerados em
`.env.mostra-photo-ids.json` local, ignorado pelo Git. Para recuperar
apenas os exemplos ausentes, use `node ops/mostra/demo-photos.mjs --restore`
sem editar os produtos simultaneamente. A restauração depende do registro
de IDs e exige uma única imagem vinculada ao produto de demonstração.

Para migrar, siga a seção de armazenamento do backend/README.md e troque
`AWS_S3_MOCK` para `false` junto com o endpoint, região, buckets e credenciais.

### Estornos do Mercado Pago

O stage usa `MERCADOPAGO_REFUNDS_SANDBOX=true` por padrão. O valor é independente de
`MERCADOPAGO_SANDBOX`, que controla a solicitação de token OAuth. O serviço compara
o campo `live_mode` do pagamento com o ambiente de estorno e bloqueia divergências.
Somente no ambiente real, após validar as contas, configure
`MERCADOPAGO_REFUNDS_SANDBOX=false` para habilitar estornos reais.

A migração V37 persiste o cancelamento antes da chamada externa. Se a operação ficar
pendente, use Retomar cancelamento no pedido. A chave de repetição é a mesma para
o pagamento e o estoque só volta quando o Mercado Pago confirma a devolução integral.
A confirmação do crédito de frete na carteira do vendedor é independente do reembolso ao comprador.
