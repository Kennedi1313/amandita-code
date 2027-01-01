# Vistoria de usabilidade da Mostra

29 de dezembro de 2026 · lote bba4d6c publicado no portal, painel, API e vitrine. Consulte também o [relatório técnico de ponta a ponta](relatorio-e2e-mostra.md) e a [vistoria da conta](vistoria-conta.md).

**Decisão sugerida — demonstração acompanhada.** O primeiro piloto deve observar uma pessoa criando a loja do zero pelo celular sem ajuda. O teste só termina quando ela consegue compartilhar a vitrine, entender quanto vai receber, separar um pedido e orientar o comprador. A operação real ainda depende dos casos pendentes abaixo.

## Evidência e limites

Chrome indica uma interação em tela. HTTP indica o resultado da requisição, sem garantir a experiência visual. Local indica teste automatizado. Revisão indica leitura do fluxo implementado. Os testes do lote anterior estão identificados como históricos. A matriz não representa cobertura integral. Nenhuma compra real ou mensagem a cliente foi enviada.

### Portal e conta

| Jornada | Evidência e melhoria | Próxima verificação |
| --- | --- | --- |
| Descobrir, criar loja e voltar ao painel | Portal com login Google, nome, endereço sugerido, orientação para o link, WhatsApp opcional e troca da conta antes de concluir. Google avançou ao passo 2 em teste anterior | Criar uma loja nova, tentar nome reservado e duplicado, voltar no celular e testar abertura do painel com pop-up bloqueado |
| Lojista que abre cadastro no painel | Revisão. O cadastro leva ao portal e o login abre a visão geral | Conferir expiração da sessão durante edição e retorno ao rascunho |
| Entrar como comprador | Chrome Sete Doces. Google, senha e criação de conta visíveis. Sessão já autenticada levou ao perfil. O cadastro foi exercitado na Amandita | Login com senha recém-criada, senha errada, cadastro duplicado e recuperação. A API ainda não oferece recuperação por e-mail |
| Cadastro por senha | Chrome Amandita. Envio vazio apontou o primeiro campo e descreveu erros. CEP 01001-000 trouxe Praça da Sé, Sé, São Paulo e SP. Sem criação de conta real | Pedir CPF e endereço só quando necessários para pagar e entregar. Hoje aparecem antes da escolha de retirada |
| Perfil e endereço | Chrome confirmou acesso aos editores na conta conectada. Revisão de foco, Escape, teclado e proteção contra CEP atrasado | Gravar e reabrir dados de uma conta descartável. Conferir se editar um endereço não altera pedidos antigos |
| Visitante | Compra histórica pelo Mercado Pago. O pedido fica acessível pelo link privado. Hoje a página avisa que quem possui o link pode confirmar | Prioridade alta. Testar retorno interrompido e recuperar acesso por canal verificado. O e-mail digitado sozinho não comprova posse do pedido |

### Escolha e compra

| Jornada | Evidência e melhoria | Próxima verificação |
| --- | --- | --- |
| Home, menu e fotos | Chrome a 375 px. Menu da Sete Doces abriu Doces. Imagens das duas lojas com largura natural de 800 px. Documento sem excesso horizontal nas páginas medidas | Rede móvel real, leitor de tela, zoom e fotos grandes ou ausentes. Revisar a categoria genérica Produtos ao lado das categorias reais |
| Categoria e faixa de preço | Chrome. Controle mínimo pelo teclado em R$ 5.000 gerou estado vazio. Máximo de R$ 11,99 ocultou o produto e R$ 12 o trouxe de volta. Uma barra com dois seletores, campos exatos e ordenação sem legenda visual. A caixa de promoção foi removida | Evitar a repetição de “Limpar filtros” no estado vazio. Mostrar na listagem a variação que satisfez o filtro, principalmente quando a mais barata está fora da faixa |
| Variações e descontos | HTTP. As faixas de 1 centavo respeitam R$ 59,90 na Amandita e R$ 12 na Sete Doces. R$ 22,80 inclui a variação de R$ 24 com 5% de desconto e R$ 24 exatos a exclui. Intervalo entre variações exclui o produto | O editor mostra preço de tabela. Acrescentar o preço final junto do desconto. Repetir com a opção promocional esgotada |
| Busca, ofertas e favoritos | Revisão. Busca ignora resposta antiga, ofertas tiveram paginação ajustada. Controle de favoritos visível no detalhe da Amandita | Filtro de preço ainda ausente na busca por nome. Testar acentos, voltar preservando filtros, favorito após login, produto pausado nos favoritos |
| Carrinho e revisão | Chrome histórico. Uma e duas unidades, retorno a uma. Agora há edição de itens no resumo e valor por linha na mensagem do checkout com frete | Preço alterado desde a inclusão, variação removida, última unidade em duas abas e falha de rede durante o redirecionamento |
| Grátis com WhatsApp | Chrome histórico. Disponibilidade, frete e pagamento são combinados na conversa. Sem frete calculado, pedido interno ou baixa automática nesse caminho. O link não comprova o envio da mensagem | Demonstrar claramente antes de compartilhar a loja. Testar número removido e retorno sem enviar. Oferecer opção explícita de retirada combinada |
| Completo sem meio de pagamento online | Chrome histórico. Revisão por WhatsApp com retirada ou entrega local. Sem envio da mensagem | Testar falta simultânea de telefone, frete e retirada. Orientar lojista na configuração que falta |
| Completo com Mercado Pago | Compra histórica de visitante criada via API e paga no navegador com saldo de teste. Reconsulta disponível quando o pagamento não está confirmado. O botão fica ocupado durante o redirecionamento | Repetir desde a vitrine com login e sem login, Pix, cartão, parcela, recusa, expiração, retorno tardio, estorno e disputa. Simular duas tentativas sem duplicar pedido |
| Asaas | Consulta de conta sandbox histórica e revisão. Corrigido retorno que abria sucesso sem identificar o pedido. A vitrine atual direciona o pagamento online ao Mercado Pago | Não anunciar como meio ativo sem checkout, divisão, conciliação e estorno completos |

### Recebimento e pós-venda

| Modalidade | Quem age e o que foi observado | Pendência |
| --- | --- | --- |
| Retirada | Loja separa e informa “Pronto para retirada”. Chrome, busca, resumo e banco confirmaram pedido #1 de visitante a R$ 24. O painel explica o link privado e não oferece concluir | Não havia link privado aberto para finalizar esse pedido. Testar nova compra com link guardado, endereço e horário visíveis até retirar |
| Entrega local | Loja informa “Saiu para entrega”. Histórico do comprador conectado mostrou #2 já entregue, R$ 24 + R$ 7 = R$ 31. HTTP validou taxa, gratuidade em R$ 100 e bloqueio fora de área | O pedido já estava concluído antes da vistoria. Falta testar confirmação em tela, endereço sem número e distância intermediária |
| Transportadora | Sandbox e Chrome. Pedido nº 4 pago no Mercado Pago com PAC, etiqueta, prévia e rastreio na mesma venda. A loja marca envio e o cliente confirma recebimento | Validar cancelamento, indisponibilidade e pagamento em navegador integrado |
| Recebimento | Histórico ou link privado, com segunda confirmação. API sob bloqueio de linha. Testes locais cobriram comprador errado, outra loja, segredo inválido, estado indevido, repetição e tentativa de regressão pelo lojista | Verificar duas abas, link perdido e notificação. Prever fluxo “Não recebi” com prazo e suporte sem marcar entregue automaticamente |
| Avaliação | Pedido nº 4. Convidado confirmou o recebimento, avaliou com 4 estrelas e viu a confirmação persistir sem segundo formulário. Avaliação publicada no painel e na vitrine, isolada da Amandita. Duplicidade coberta em teste local | Validar perda de conexão durante o envio e moderação em piloto |
| Cancelamento e reembolso | Revisão. Cancelamento por evento do provedor não é prova de reposição do estoque | Definir quem decide devolver ao estoque, histórico de eventos e aviso ao cliente. Testar reembolso parcial e disputa antes de operar com dinheiro real |

### Gestão da loja

Chrome a 360 px abriu visão geral, vendas, clientes, produtos, avaliações, loja, recebimentos, frete, plano, categorias e perfil. As larguras de documento medidas não ultrapassaram 360 px. Isso não exclui rolagem dentro de tabelas ou problemas de teclado. O painel da plataforma ficou fora do escopo.

| Fluxo | Resultado | Próxima melhoria ou teste |
| --- | --- | --- |
| Visão geral, filtro e detalhe de vendas | Pedido #1 visível, gaveta a 360 px e instrução correta. Testes locais para as três modalidades | Testar busca sem resultado, edição de rastreio e erro de conexão em tela |
| Clientes | Tabela de contatos acessível. Nenhum dado pessoal alterado | Cartões no celular e CPF oculto por padrão. Revelar apenas quando necessário |
| Criar e editar produto | Ambos os diálogos medidos a 360 px. Escape fechou edição. Duas variações, estoques, descontos e dimensões visíveis. Ciclo HTTP histórico criou, pausou, editou, republicou e removeu produtos temporários | Proteger rascunho ao fechar, validar campos condicionais e mostrar o preço após desconto |
| Categorias e subcategorias | Tela aberta. Na revisão, Remover chama exclusão imediatamente e a interface tenta restaurar a lista em erro | Confirmar remoção com nome e impacto nos produtos. Testar categoria com filhas e troca de categoria sem perder vínculos |
| Loja, imagens e perfil | Telas abertas. Fotos de produto persistiram após publicação. Não foram alterados logo, banner, avatar nem dados pessoais nesta rodada | Salvar cada mídia, conferir na vitrine após reinício e testar tamanho inválido. Isolar ações permanentes de edição cotidiana |
| Recebimentos, frete e plano | Telas abertas. Assinatura sandbox histórica processada e renovação cancelada. Período pago consultado novamente | Primeira ativação a partir do Grátis, inadimplência, renovação, expiração e destino dos produtos acima da cota |
| Operação | Inicialização a frio afetou as duas vitrines. Com serviços ativos 33 rotas passaram | Evitar publicar mapa incompleto quando a API demorar. Monitorar tempo até aparecer produto real e não só resposta HTTP. Substituir textos “Loading...” |

## Ordem de trabalho antes de captar clientes

1. Preservar comprovante e link do visitante mesmo se fechar a aba do pagamento. Testar nova retirada e entrega com confirmação real pela tela do comprador.
2. Garantir conciliação de pagamento, estoque e estorno. Testar última unidade, evento repetido e retorno interrompido.
3. Observar cadastro e primeira venda de uma lojista sem ajuda, reduzir o cadastro do comprador e implementar recuperação de acesso.
4. Proteger edições e exclusões, exibir preço final por variação e unificar os filtros de catálogo, ofertas e busca.
5. Medir disponibilidade a frio, restaurar cópia do banco e fotos em ambiente separado e testar alertas antes de usar chaves reais.

## Painel do lojista · publicação a1b529c

- Categorias fica junto de Produtos. O botão + cria dentro da linha selecionada. O menu permite renomear, mover, configurar o pacote padrão e excluir. Arrastar muda a posição na hierarquia, com ordenação alfabética entre irmãs.
- Produtos tem busca com pausa curta e filtro por caminho. O formulário de produto cria e seleciona uma categoria sem fechar a edição. Peso e medidas ficam recolhidos. Pausar, publicar e excluir estão no menu do cartão.
- Clientes tem busca e layout adaptado ao celular. Avaliações permite filtrar publicadas e ocultas. Perfil, plano, frete, recebimentos e início tiveram títulos repetidos e textos auxiliares reduzidos.
- Vendas mantém a ação seguinte em destaque. O menu de vendas pagas pelo Mercado Pago oferece cancelamento integral antes do envio. O vendedor confere o total e decide se os produtos voltam ao estoque.

No Chrome, a Sete Doces passou em criação, mudança de nível, renomeação e remoção de uma subcategoria temporária. O teste preservou a categoria com conteúdo criado pelo usuário. Busca, filtro de produto, menu de produto, nova categoria no formulário, clientes e avaliações foram conferidos. Não foi observada rolagem horizontal a 360 px nas telas testadas.
