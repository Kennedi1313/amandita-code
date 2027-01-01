# Conta do comprador

Revisão de código da vitrine. Em `frontend/`, passaram `npm run lint` e `node_modules/.bin/tsc --noEmit --incremental false`. As referências abaixo são relativas a essa pasta e correspondem à versão revisada. Esta vistoria não incluiu navegador, publicação, envio de e-mail nem criação ou alteração de contas reais.

## O que mudou

| Jornada | Evidência | Resultado esperado |
| --- | --- | --- |
| Entrar | `pages/login/index.tsx:175`, `lib/client.ts:39` | Quem criou uma senha agora pode voltar com e-mail e senha. O formulário usa a autenticação existente da loja, informa falhas e desativa o botão durante o envio. |
| Google | `pages/login/index.tsx:80`, `pages/login/index.tsx:134` | Se o script falhar, a tela orienta a recarregar. Se faltar a UF do endereço, o comprador passa pela conta para completar o perfil. |
| Criar conta | `pages/login/index.tsx:263`, `pages/signup/index.tsx:18`, `pages/signup/index.tsx:60` | O link de cadastro fica junto ao login. O cadastro comum termina no perfil. Quem veio da finalização pode retornar a ela. A confirmação da senha fica fora do envio. |
| Digitar no celular | `components/createCustomerForm.tsx:20`, `components/textInput.tsx:22`, `components/textInput.tsx:49` | Campos com rótulos vinculados, teclados adequados, preenchimento automático e opção de mostrar a senha. Após erro, o foco vai ao primeiro campo inválido. |
| Editar perfil | `pages/account/index.tsx:47`, `pages/account/index.tsx:531`, `pages/account/index.tsx:577` | Ao abrir o editor, o fundo para de rolar. Tab circula pelos controles, Escape fecha e o foco volta ao elemento anterior. O botão de fechar mede 48 px com fonte raiz padrão. |
| Editar endereço | `components/accountAddressFields.tsx:15`, `components/accountAddressFields.tsx:31`, `lib/customerValidation.ts:14` | Cadastro e edição compartilham consulta de CEP e validações. Uma resposta antiga é descartada quando o CEP muda. Campos alterados durante a espera são preservados. A digitação manual continua disponível se o serviço falhar. |

## Limitações e prioridades

1. **Recuperação de senha local pendente.** Em `pages/login/index.tsx:244`, há orientação sobre senhas salvas e um link para recuperação da própria conta Google quando configurada. Não encontrei um fluxo de redefinição para compradores em `backend/src/main/java/com/amandita/auth` ou `customer`. Para oferecer recuperação por e-mail, implementar na API um link temporário de uso único associado à loja e testar expiração, reutilização e entrega. O texto da tela não promete envio.
2. **Regras de cadastro.** A nova senha aceita de 8 a 64 caracteres no formulário. O login não restringe senhas existentes. Validar a mesma regra no servidor antes de tratá-la como política da plataforma. CPF e UF têm validação de formato. O número do endereço ainda precisa ser inteiro positivo. Avaliar imóveis sem número e cadastro progressivo, deixando os dados de entrega para quando forem necessários.
3. **Endereço principal.** O perfil trabalha com um endereço. Para oferecer vários, criar seleção explícita e definição de endereço preferido. Avaliar confirmação ao fechar uma edição com alterações pendentes.

## Verificação prática ainda necessária

- Em cada loja, criar uma conta de teste, sair e entrar novamente. Conferir se o perfil e o endereço salvos pertencem à loja correta. Repetir com senha incorreta e com o mesmo e-mail em outra loja.
- Em largura de 320 e 390 px, abrir o teclado, alternar visibilidade da senha, enviar com erros e conferir foco e leitura das mensagens. Repetir com leitor de tela e zoom de 200%.
- Consultar dois CEPs em sequência com rede lenta, editar a rua antes da resposta e testar preenchimento manual sem ViaCEP. Salvar, recarregar e comparar os dados.
- Abrir cada editor com teclado, percorrer nos dois sentidos, fechar com Escape e conferir a restauração do foco. Testar falha de gravação e nova tentativa.
