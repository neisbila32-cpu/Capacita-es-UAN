# Capacitações UAN — GitHub Pages + Supabase

Versão candidata à migração, sem contas individuais. Não publicada nem validada em produção. A interface, os cinco layouts, o cronograma, os relatórios, o guia e os testes originais foram mantidos. Não há registros reais no ZIP. O banco começa vazio.

## 1. Banco de dados

No painel https://supabase.com/dashboard, abra um projeto novo dedicado à UAN (não execute sobre tabelas existentes). Abra SQL Editor > New query. Copie o conteúdo integral de `supabase/migrations/0001_uan.sql`, cole e execute uma vez. Em Table Editor confira `themes` e `sessions`. O acesso direto público a essas tabelas e à função SQL foi revogado; a Edge Function é a única interface prevista.

## 2. Edge Function

No mesmo projeto, abra Edge Functions > Deploy a new function > Via Editor (os rótulos podem variar). Nome: `capacitacoes`. Substitua o código inicial pelo conteúdo completo de `supabase/functions/capacitacoes/index.ts` e publique. Abra os detalhes da função e desative Verify JWT / Enforce JWT verification. A função tem sua própria verificação de acesso. As variáveis SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são fornecidas pelo ambiente da função; nunca coloque a chave de serviço no GitHub ou no navegador.

Escolha um modo de acesso:
- **Teste público, sem login:** em Edge Functions > Secrets, crie `UAN_PUBLIC_DEMO` com valor `true`. Use exclusivamente dados fictícios em um projeto separado. Qualquer pessoa pode consultar, alterar e apagar tudo; CORS não é autenticação. Não use este modo com dados reais.
- **Uso com código compartilhado, sem contas individuais:** deixe `UAN_PUBLIC_DEMO` ausente (ou `false`) e crie `UAN_ACCESS_CODE` com um código aleatório de pelo menos 20 caracteres. O site pede o código apenas quando necessário e o conserva em memória até recarregar a página. Todos com o código podem editar. Não compartilhe o código publicamente. A proteção é básica; a instituição precisa aprovar o uso e avaliar controles adicionais, como auditoria, limitação de requisições e gestão de acesso, antes de inserir registros reais.
- Sem nenhum desses modos, a API permanece bloqueada.

## 3. GitHub

Faça uma cópia do repositório original antes de atualizar. Extraia o ZIP e copie os arquivos para a raiz do repositório `Capacita-es-UAN`, incluindo a pasta oculta `.github`. Não copie a pasta externa como subpasta. Se usar GitHub Desktop, preserve `.git`. Os arquivos legados `worker`, `db`, `migrations` e `wrangler.jsonc` não participam da nova compilação; podem ser removidos depois de guardar o original. Não envie backups de dados, senhas ou chaves privadas.

Em Settings > Secrets and variables > Actions > Variables > New repository variable, crie `VITE_SUPABASE_URL` com a URL pública do projeto (https://SEU-PROJETO.supabase.co), sem caminho adicional. Não é uma senha. Em Settings > Pages, escolha GitHub Actions como Source. O GitHub Free requer repositório público para Pages; confira a ausência de informações privadas e a autorização para publicar o código antes de mudar a visibilidade. Em Actions, execute o workflow Publicar no GitHub Pages (Run workflow), se ele não rodar automaticamente. A compilação usa Node 24 e testa o projeto antes de publicar.

Endereço previsto: https://neisbila32-cpu.github.io/Capacita-es-UAN/ (somente depois de publicação bem-sucedida). Se alterar o nome do repositório, ajuste `base` em `vite.config.ts` e se alterar a conta, ajuste a origem CORS na Edge Function.

## 4. Teste antes do uso

Confira no Actions se instalação, testes, build e deploy passaram. Em um banco de teste, crie tema, agende sessão, registre realização, confira previsão, edite, gere PDF e apague os registros fictícios. Abra em dois navegadores e recarregue para verificar sincronização. Teste também conflitos de edição, bloqueio de datas futuras, exclusão em cascata e acesso sem código no modo protegido. A verificação de conflito herdada usa data e status, não detecta todas as alterações concorrentes de outros campos.

Para trazer dados históricos, exporte os registros da origem (ChatGPT Sites ou D1), preserve IDs e owner=capacitacoes-uan e importe temas antes das sessões. Valide as contagens e previsões. Não publique os dados no GitHub.

## Limites da validação

Neste ambiente passaram os 24 testes originais de cronograma e relatórios. Não foi possível instalar as dependências offline; a compilação completa, os testes Zod e a execução do PostgreSQL/Edge Function precisam ser validados no ambiente de destino. Não foi feito deploy. As dependências legadas foram mantidas no package-lock para preservar a instalação reproduzível; não são utilizadas pelo frontend novo. A hospedagem e o banco dependem dos limites e termos dos planos gratuitos.
