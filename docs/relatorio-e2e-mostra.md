# Mostra Digital · relatório de prontidão

**28 e 29 de dezembro de 2026 · Stage público · Decisão recomendada**

**Liberar demonstrações acompanhadas. Aguardar para receber vendas reais.** O lojista já consegue testar catálogo, fotos, retirada e entrega. Uma compra de teste foi aprovada e baixou o estoque uma vez. Ainda falta comprovar o caminho de um lojista novo até a primeira venda, a recuperação de dados e o comportamento de pagamentos sob falhas.

## Compra com PAC e etiqueta no mesmo pedido · 29/12/2026

**Passou no stage.** Pedido nº 4 da Sete Doces, criado pela vitrine como convidado. Uma caixa de seis brigadeiros por R$ 12,00 e PAC de R$ 30,66 para 01001-000, total R$ 42,66. O botão Pagar ficou desabilitado no navegador integrado. A mesma preferência foi retomada no Chrome, onde a seleção de saldo ficou disponível após voltar à escolha do meio de pagamento. O Mercado Pago Sandbox aprovou o valor com saldo de teste e a vitrine voltou para Pedido confirmado nº 4. Não foi testada a limpeza do carrinho original entre navegadores.

No painel, a venda apareceu paga com PAC. O estoque da variação de seis caiu de 100 para 99 e a outra permaneceu em 100. O lojista iniciou a separação e gerou uma etiqueta na primeira confirmação com documento temporário do perfil sintético. A prévia da etiqueta e da DACE carregou duas imagens de 770 × 1084. Após atualizar o painel, Imprimir etiqueta continuou disponível. A consulta retornou released com código de rastreio para a mesma remessa. O CPF foi restaurado para vazio. Ao final dessa etapa, o pedido ficou em separação, sem postagem ou cobrança real.

Para rever a evidência sem comprar novamente, execute `MOSTRA_SALE_ID=4 MOSTRA_EXPECT_PAC=1 node ops/mostra/check-e2e.mjs` com as contas locais de teste. Na rodada imediatamente após a venda, `MOSTRA_STOCK_BEFORE=200` também confirmou a baixa. A Amandita não teve acesso ao pedido.

## Pós-venda do pedido nº 4

A loja marcou o pedido como enviado e atualizou o rastreio do Melhor Envio. O código do link privado coincidiu com o do painel. A consulta da remessa no ambiente de teste trouxe `released`. O Melhor Rastreio público rejeitou o código fictício tanto pelo link quanto pela digitação manual. Nenhum pacote foi postado. A versão `c528e61` distingue as remessas pela origem salva na emissão. Exibe o código e o aviso de simulação no sandbox, reservando o link externo para remessas reais. Os eventos de transporte reais continuam pendentes de validação.

O link de convidado permite confirmar o recebimento em duas etapas. A API só aceita avaliação após entrega, com o token do pedido, na loja correta e para um item dessa compra. A avaliação pública de convidado identifica o autor como “Cliente verificado”. A suíte Java passou com 72 testes e um ignorado. O lint e o build da vitrine passaram.

**Resultado final do pedido nº 4** — O convidado confirmou o recebimento pelo link privado e enviou quatro estrelas com o comentário “Teste de avaliação no ambiente de demonstração. Sem entrega física.”. A confirmação persistiu após recarregar e não apareceu outro formulário. A vitrine mostrou 4/5, o painel registrou a avaliação como publicada e Vendas mostrou Entregue. A API confirmou uma única avaliação, ausente no painel da Amandita. O estoque permaneceu em 199 unidades (99 e 100 por variação).

Para repetir a leitura de venda e avaliação, use `MOSTRA_EXPECT_REVIEW=1 MOSTRA_SALE_ID=4 MOSTRA_EXPECT_PAC=1 node ops/mostra/check-e2e.mjs`.

## Histórico de logística e vitrine anterior ao pedido nº 4

Na Sete Doces, o aplicativo KIZI foi autorizado no sandbox do Melhor Envio após corrigir o callback. Origem sincronizada no RN, agência AC Pitimbu. A caixa de teste ficou com 22 × 16 × 8 cm e 500 g. Para 01001-000, PAC custou R$ 30,66 em 7 dias e SEDEX R$ 63,10 em 3 dias. Mini foi recusado pelas dimensões. A vitrine usa o preço personalizado da cotação assinada quando disponível.

O pedido temporário de visitante nº 3, de R$ 42,66, foi criado diretamente em preparação, sem pagamento. A primeira resposta de compra não identificou a etiqueta e a API falhou ao serializar o pedido. A reconciliação recuperou a etiqueta existente. Após a correção, impressão retornou 200, a prévia no Chrome carregou duas imagens, o rastreio retornou código e uma tentativa duplicada retornou 422. Não houve segunda compra para repetir a emissão inicial corrigida. O teste não cobre impressão física, postagem, cancelamento ou entrega.

O pedido temporário e seu item foram removidos. O CPF de teste foi retirado e os dois pedidos originais e 200 unidades permaneceram. Para nova emissão, preencher o documento do remetente. A compra Mercado Pago foi um teste separado. A API passou em 71 testes locais, com um teste PostgreSQL via Docker pulado. O painel passou em sete.

A vitrine Next.js renderiza início, categorias, ofertas e detalhes no servidor. O teste `node ops/mostra/check-ssr.mjs` remove scripts e estilos e verifica conteúdo, preços, links, dados estruturados e isolamento entre domínios. O Worker do stage envia `noindex, nofollow`. Em produção, retirar essa regra dos domínios públicos e validar a indexação no Search Console. O teste de HTML não comprova indexação.

| Ambiente | Uso |
| --- | --- |
| [Portal](https://mostradigital.com.br/login) | Entrada com Google e criação de loja |
| [Painel](https://admin.mostradigital.com.br) | Mesma aplicação para as duas lojas. O token determina o lojista |
| [Amandita](https://amandita.mostradigital.com.br/details/1) | Grátis · brincos de demonstração a R$ 59,90 |
| [Sete Doces](https://setedoces.mostradigital.com.br/details/3) | Completo · caixa de brigadeiros com variações a partir de R$ 12,00 |
| Infraestrutura | Cloudflare com roteador compartilhado, Render, Postgres no Neon. Independente do computador local |
| Versões | Compra, autorização e cancelamento no sandbox antes do lote de persistência. Lote funcional 2600392. Atualização de dependências b81e02d. Usabilidade bba4d6c |

As contas e os produtos são de demonstração. O WhatsApp é o suporte compartilhado e o endereço de retirada é fictício. Não orientar clientes a fazer retiradas. Não houve pagamento com dinheiro real, expedição real ou envio de mensagem pelo WhatsApp.

## Nova vistoria de 29 de dezembro

[Ver jornadas, achados e próximos testes](vistoria-usabilidade.md). Os quatro serviços passaram a usar bba4d6c. No Chrome, a visão geral e o detalhe confirmaram o pedido #1 pronto para retirada. O histórico do comprador conectado mostrou o pedido #2 já entregue com taxa local. Apenas o comprador pode confirmar recebimento pelo histórico ou pelo link privado. Essa transição passou em testes locais e ainda não foi concluída no navegador com a nova versão.

O teste histórico de 10 para 9 unidades corresponde à compra original. Na repetição, a expectativa de pedido ainda aprovado e estoque 9 falhou. O pedido agora está em ENVIADO, que representa pronto para retirada, com stock_decremented verdadeiro. O catálogo passou a duas variações de 100 unidades cada. O teste atual compara a etapa paga com o resumo e só verifica a baixa numérica quando informado o estoque anterior à compra. Alterar o catálogo invalida aquela comparação histórica.

No Neon, após a nova publicação, dois arquivos somaram 201.526 bytes com o mesmo controle de conteúdo da migração. As imagens abriram no Chrome sem reenvio. Na rodada fria anterior ao lote, os dois mapas de site omitiram os produtos e a página inicial da Amandita levou 18,957 s. O log do Render registrou inicialização da API em 109,585 s. Com os serviços ativos, 33 rotas passaram, mediana 204 ms e p95 1.507 ms. Restaram dois avisos no HTML inicial, no portal e no painel. Nenhum desses tempos mede todo o carregamento visual.

## Como interpretar os resultados

**Chrome** significa interação observada na interface. **HTTP** significa chamadas à API ou às páginas públicas. **Local** significa teste automatizado ou compilação. **Parcial** identifica as etapas efetivamente concluídas. A leitura de um pedido pela API do painel confirma os dados entregues à tela. Ela não comprova a apresentação visual da linha no navegador.

## Jornada de compra e cobrança

| Etapa | Resultado | Evidência e limite |
| --- | --- | --- |
| Grátis, vitrine e carrinho | Passou · Chrome | Produto correto, 1 unidade R$ 59,90, 2 unidades R$ 119,80, retorno a 1 unidade |
| Grátis, revisão e contato | Passou · Chrome | Link para o suporte com nome, produto, quantidade e subtotal. Frete e pagamento combinados na conversa |
| Grátis, entrega calculada | Passou · HTTP | Cotação local bloqueada com 409. A experiência de retirada no Grátis merece teste separado |
| Completo sem Mercado Pago | Passou · Chrome | Antes de conectar o vendedor, revisão por WhatsApp com retirada sem CEP por R$ 24 ou entrega com endereço por R$ 31 |
| Entrega local | Passou · HTTP e Chrome | CEP 01001-000. Produto de R$ 24 e taxa de R$ 7. Número do endereço obrigatório. No subtotal de R$ 100 a taxa cai para zero |
| Área de entrega | Passou · HTTP e Chrome | CEP 20040-002 recusado fora do raio. O botão permaneceu bloqueado. O CEP atendido liberou a continuação |
| Precisão intermediária | Parcial | CEP 01310-100 sem coordenadas confiáveis na consulta. A faixa de R$ 12 entre 5 e 15 km ainda precisa de um CEP confiável |
| Conexão do vendedor | Passou · OAuth | Aplicação Checkout Pro da conta Marketplace de teste. Adicionado retorno HTTPS da Mostra sem excluir o antigo |
| Compra de uma caixa | Passou · HTTP e Chrome | Pedido nº 1 criado pela API com retirada e dados de teste, R$ 24, inicialmente pendente. Pagamento pelo Buyer no Sandbox com saldo fictício. A vitrine passou de aguardando para confirmado |
| Confirmação no painel | Passou · HTTP | Busca e resumo retornaram o pedido aprovado e o total de 2.400 centavos. A outra loja não recebeu o pedido |
| Estoque | Passou · HTTP e local | 10 unidades antes, 9 após aprovação e 9 nas consultas seguintes. Notificação duplicada coberta por teste automatizado local |
| Assinatura | Passou · Sandbox | O e-mail comum foi rejeitado pelo ambiente de teste. Com o e-mail do Buyer, o Mercado Pago registrou R$ 49,90 mensais e o pagamento ficou processado após sincronização |
| Ativação de plano | Parcial | Sete Doces já estava no Completo para testar as funções antes da cobrança. O salto automático de Grátis para Completo ainda não foi provado nessa loja |
| Cancelamento | Passou · HTTP | Renovação da assinatura de teste cancelada, acesso mantido até 28/01/2027. Expiração futura e falha na renovação não foram observadas ao vivo |
| Webhooks | Parcial | A compra convergiu para aprovada. Não há evidência que distinga webhook de reconciliação. Para a assinatura houve sincronização explícita. A página de plano sincroniza ao abrir e a API agenda nova consulta a cada cinco minutos enquanto ativa |
| Melhor Envio | Sandbox | OAuth, endereço de origem, cotação, etiqueta, impressão em prévia, rastreio e bloqueio de duplicidade. Detalhes abaixo. |

## Cadastro, catálogo e isolamento

| Verificação | Resultado |
| --- | --- |
| Login Google no portal | Chrome avançou ao passo 2 após registrar as origens do portal, www, painel e duas vitrines. Não foi concluído o cadastro de uma terceira loja pessoal |
| Duas contas de lojista | Login e configurações por HTTP, tanto no stage quanto pelo servidor local conectado ao stage. Bancos locais independentes não contêm necessariamente esses logins |
| Domínio contrário no cabeçalho | A loja do token prevaleceu. Produtos de outra loja retornaram 404. A busca e o resumo de vendas foram conferidos nas APIs autenticadas |
| Catálogo legado | Quatro rotas passaram a filtrar pela loja. Regressão remota de listagem e detalhe de produto. Categorias antigas e filtro por categoria ainda precisam de testes específicos |
| Fotos públicas | Upload, leitura autenticada, capa e galeria de ambas as lojas. O navegador decodificou duas fotos de 800 × 800 no cartão e no detalhe. Acesso pelo domínio errado retornou 404 |
| Edição com Neon | Produtos temporários 6 e 7, sem estoque. Criação multipart, pausa, página e imagem públicas 404, leitura pelo admin, preço de R$ 12,34 para R$ 19,90, troca de foto, republicação e remoção passaram nas duas lojas |
| Limpeza | Os produtos de teste foram desativados e suas fotos removidas. A tabela voltou a ter dois objetos totalizando 201.526 bytes |
| Falha de armazenamento | Na configuração anterior sem acesso à AWS, o envio devolveu 503 e a transação desfez o cadastro incompleto. Limites 413 e 507 do novo provedor cobertos localmente |
| Identidade visual, avatares e dispositivos | Validações automatizadas parciais. Ainda faltam troca de logo e banner com recarga, fotos HEIC em iPhone, navegação por teclado e leitor de tela em aparelhos reais |

### Persistência de fotos

O stage usa a tabela privada `stage_media` no banco da Mostra. Os arquivos foram copiados mantendo seus identificadores. A configuração usa `MEDIA_STORAGE=postgres` e `AWS_S3_MOCK=false`. Não exige cartão, R2 ou chaves da AWS. Os limites definidos para este projeto são 64 MiB compartilhados e 5 MiB por arquivo armazenado. Os 201.526 bytes originais ocupam cerca de 0,30% dessa cota. A cota não mede índices, tabelas de negócio, tráfego, cópias ou tempo de computação.

Para produção, manter o armazenamento privado, separar ambientes e migrar os objetos antes de mudar as variáveis. Há um [guia de provedores](../backend/README.md). A franquia do [Neon](https://neon.com/pricing) cobre projetos pequenos e tem limites de computação, armazenamento e transferência. O [Render gratuito](https://render.com/docs/free) pode suspender a API e a vitrine após inatividade. Imagens persistentes não eliminam o tempo de inicialização.

## Engenharia e qualidade

| Conjunto | Resultado |
| --- | --- |
| Java | 68 aprovados de 69, zero falhas. Teste de PostgreSQL com Testcontainers não executado. Filtro conferido por HTTP no stage. Inclui cota, seleção de endpoint, pagamento, assinatura, catálogo e frete |
| JavaScript | 4 verificações de fotos, 3 de pedidos e 2 do roteador aprovadas |
| Builds | Portal e painel Vite, vitrine Next.js 16 com webpack, TypeScript e lint de vitrine aprovados. O painel ainda avisa sobre pacote maior que 500 kB. React 18 precisa de migração antes da próxima versão principal do Next |
| Dependências de produção | npm audit --omit=dev antes da atualização encontrou 7 alertas na vitrine, incluindo 1 crítico, 1 no painel e 1 no portal. Depois, zero nos três. Não inclui dependências de desenvolvimento, Java, infraestrutura ou auditoria de segurança completa |
| Ambiente local | docker compose config --quiet validou a definição. A pilha completa não foi reiniciada no Mac. Painel da plataforma fora do escopo |
| HTTP inicial | Antes das melhorias, 33 rotas sem falha HTTP, 27 respostas com alertas de HTML, mediana 216 ms e p95 757 ms. É uma amostra por página, sem execução de JS e sem recursos adicionais |

## Melhorias aplicadas

- **Portal.** Link direto para quem já tem loja, aviso de WhatsApp opcional, validação de endereço reservado e contato, recuperação do carregamento do Google, endereço canônico por ambiente.
- **Painel.** Compressão de imagens grandes no navegador, validação de tipo e lote, mensagens para tamanho e cota, manutenção das alterações pendentes ao editar identidade visual e idioma pt-BR.
- **Vitrine.** Valores sem zero à esquerda, totais coerentes, indicação clara de retirada ou entrega, mensagens de CEP, remoção de promessa de parcelamento sem confirmação e metadados iniciais por domínio.
- **API.** Armazenamento transacional das imagens no Postgres do stage, ordenação da galeria, isolamento de rotas antigas, limite de espaço, substituição do avatar e proteção do login contra falha ao importar a foto opcional.
- **Manutenção.** Atualização de dependências de produção, remoção de bibliotecas sem uso e verificações repetíveis de roteamento, catálogo, imagens, frete e venda.

## Decisões para o lançamento

| Prioridade | Próxima entrega | Condição para encerrar |
| --- | --- | --- |
| Antes da primeira venda real | Fazer a jornada de uma lojista nova em celular | Sem intervenção técnica, criar loja, publicar foto e preço, configurar contato e recebimento, comprar pela vitrine e localizar o pedido no painel |
| Antes da primeira venda real | Conciliar pagamentos e reembolsos | Registro auditável de webhook válido e duplicado, recusa, expiração, estorno e indisponibilidade. Cada evento altera estoque e receita uma única vez |
| Antes da primeira venda real | Concorrência na última unidade | Duas compras concorrentes para uma unidade não produzem estoque negativo ou duas promessas de entrega sem tratamento |
| Antes da primeira venda real | Recuperação e operação | Restaurar Postgres e fotos em ambiente separado, comparar quantidades e valores, medir tempo de recuperação e alertar sobre falha de pagamento ou falta de espaço |
| Antes da primeira venda real | Segurança e privacidade | Revisar dados fiscais expostos na resposta pública, limitar tentativas de login e criação, conferir acesso por função, rotacionar credenciais de teste compartilhadas e separar chaves de produção |
| Antes da primeira venda real | Infraestrutura | Endereço e recebedor reais, retirada, políticas, suporte, HTTPS, dados fictícios removidos, disponibilidade sem suspensão e monitoramento de erros |
| Antes de cobrar lojistas | Ciclo de assinatura | Testar primeira ativação a partir do Grátis, inadimplência, renovação, cancelamento e retorno ao Grátis com mais de dez produtos publicados |
| Antes de prometer frete integrado | Logística | Provar faixa de 5 a 15 km, CEP inválido e indisponibilidade, validar cancelamento da etiqueta |
| Primeiro piloto | Simplificar o primeiro pedido | Painel com três ações claras — publicar produto, escolher como receber, compartilhar link. Mostrar o que falta e permitir pedido de teste sem venda real |
| Primeiro piloto | Acessibilidade e desempenho | Testes em Android e iOS com rede móvel, teclado e leitor de tela. Medir carregamento frio e quente, reduzir o maior pacote do painel e revisar formulários |
| Após piloto | Escalabilidade | Usar armazenamento de objetos por ambiente, quotas por loja, cache de imagens versionadas, logs com ID de pedido sem dados pessoais e migração planejada para React 19 |

## Como repetir

Na raiz do projeto, com Node 24 e os acessos locais em arquivo ignorado pelo Git, execute os testes de leitura. O cenário da venda depende do pedido ainda recente, do plano vigente e do estoque sem alterações posteriores.

```sh
node --test admin/test/*.test.js ops/mostra/router.test.mjs
node ops/mostra/check-routes.mjs
node ops/mostra/check-e2e.mjs
MOSTRA_SALE_ID=1 node ops/mostra/check-e2e.mjs
(cd backend && mvn test)
(cd frontend && npm run lint && npm run build)
(cd admin && npm run build)
(cd portal && npm run build)
docker compose config --quiet
```

Os comandos seguintes fazem gravações exclusivamente no stage. O primeiro pode preencher foto ausente nos dois produtos de demonstração. O segundo cria itens sem estoque e remove os próprios testes. Não execute durante uma apresentação ou com dados de clientes.

```sh
node ops/mostra/demo-photos.mjs
node ops/mostra/check-product-cycle.mjs --stage-write
```

Não há credenciais, tokens de acompanhamento, dados de cartão ou documentos pessoais neste relatório.

## Verificação da publicação 10034f1

Nove verificações sem JavaScript passaram tanto localmente como no stage, incluindo duas respostas 404 para produtos de outra loja. As 33 rotas públicas passaram. Houve quatro avisos no HTML inicial (portal sem H1, painel sem descrição, H1 ou canonical e duas páginas 404 sem título). A mediana foi 237 ms e o percentil 95 foi 597 ms nessa rodada com API aquecida.

No Chrome, preço e ordenação mediram 44 px de altura e começaram na mesma linha a 375 e 1440 px de largura, sem rolagem horizontal. A opção Menor preço foi selecionada e a faixa abriu com dois seletores. Nenhum erro de console. Com um produto na categoria, a mudança da ordem relativa entre produtos não foi observável.
