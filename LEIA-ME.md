# Capacitações UAN na Cloudflare

Esta cópia contém o guia **Como usar**, os cinco layouts, o cronograma, o histórico e os relatórios. A interface usa o banco D1 já criado na conta da Cloudflare. A equipe entra pelo Cloudflare Access.

## 1. Colocar os arquivos no GitHub

Extraia este ZIP. Abra ou clone no GitHub Desktop o repositório privado `capacitacoes-uan`. Copie para a raiz do repositório todos os arquivos extraídos, incluindo o `.gitignore`. Confira se o `package.json` e o `wrangler.jsonc` estão diretamente na raiz. Faça o commit e clique em **Push origin**.

## 2. Criar as tabelas e publicar o Worker

Abra o PowerShell na pasta que contém o `package.json`. Com Node.js 22.18.0 ou mais recente, rode:

```powershell
npm ci
npx wrangler login
npm run db:migrate
```

No login do Wrangler, entre na conta que tem o banco `capacitacoes-uan`. O arquivo `wrangler.jsonc` já contém o ID do banco mostrado no painel e o vínculo `DB`. O último comando aplica o esquema SQL uma vez no banco remoto. O banco começa vazio e pode receber os registros após a configuração de acesso.

Abra **Cloudflare → Workers & Pages → Create application → GitHub**. Escolha o repositório `capacitacoes-uan` e use estes valores na publicação:

| Campo | Valor |
| --- | --- |
| Nome do Worker | `capacitacoes-uan` |
| Branch de produção | `main` (ou a branch em que o código foi enviado) |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | Raiz do repositório |

Use **Save and Deploy**. O painel informa o endereço `workers.dev`.

## 3. Configurar a entrada da equipe

1. No painel da Cloudflare, ative **Zero Trust** e adicione **One-time PIN** em **Integrations → Identity providers**.
2. No Worker, abra **Access → Protect this Worker behind Access → All traffic**. Configure a política **Allow** para os e-mails da equipe. Para informar e-mails individuais ou selecionar o método de login, edite a aplicação gerada em **Zero Trust → Access controls → Applications**. Use **One-time PIN** como opção de login.
3. Copie a URL da equipe do Zero Trust e o **Application Audience (AUD) Tag** da aplicação. Na aplicação, o AUD fica nas configurações adicionais. No Worker, abra **Settings → Variables and Secrets** e defina as variáveis abaixo para o ambiente de produção.

| Variável | Valor |
| --- | --- |
| `ACCESS_TEAM_URL` | URL da equipe do Zero Trust, no formato `https://seu-time.cloudflareaccess.com` |
| `ACCESS_AUD` | Tag AUD da aplicação de Access que protege este Worker |
| `UAN_EDITOR_EMAILS` | E-mails de quem pode editar, separados por vírgulas |

Salve e aplique as variáveis no Worker. Pessoas autorizadas no Access consultam o mesmo banco. Quem também estiver em `UAN_EDITOR_EMAILS` pode cadastrar, alterar e excluir registros. Teste o link com um editor e com um usuário de consulta antes de divulgar.

## 4. Trazer o histórico, se necessário

Os registros do site anterior ficam no banco do ChatGPT Sites. Para levá-los à Cloudflare, exporte os dados da conta de origem e importe-os no novo D1 antes da troca de endereço. As duas tabelas do novo banco são `themes` e `sessions`. Para uma importação controlada, preserve os identificadores de temas e sessões e use `capacitacoes-uan` na coluna `owner` de ambas. Verifique o total de temas e registros e confira as previsões na interface.

## Referências

- [Integração com GitHub em Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Cloudflare Access para Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)
- [Login por código de uso único](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/)
