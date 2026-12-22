# Zelo

Webapp familiar para organizar consultas, exames e lembretes de saúde.

## Requisitos

- Node.js `>=22.12.0`
- npm
- Projeto Supabase com Auth configurado

## Configuração local

1. Instale as dependências da versão travada no `package-lock.json`:

   ```sh
   npm ci
   ```

2. Copie `.env.example` para `.env.local`:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   No macOS/Linux, use `cp .env.example .env.local`.

3. No painel do projeto Supabase, abra **Project Settings → API** e informe
   a URL do projeto e a chave pública `anon`/publishable:

   ```dotenv
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-publica
   ```

   Valores `VITE_*` são incorporados ao build e ficam visíveis no bundle do
   navegador; não são segredos. No front-end, use somente a URL do projeto e a
   chave pública `anon`/publishable. Nunca use nem exponha a chave
   `service_role`.

4. Inicie o servidor local do Vite:

   ```sh
   npm run dev
   ```

   O app usa o projeto Supabase configurado em `.env.local`; não inicia um
   projeto Supabase local nem aplica migrations automaticamente.

## Configuração do Supabase

- Use o projeto Supabase que contém o schema do Zelo e o bucket privado
  `anexos`. A aplicação não cria as tabelas, enums, políticas, usuários ou
  bucket. Confira o schema existente antes de aplicar qualquer SQL.
- Em **Authentication → Providers**, mantenha o provedor de e-mail habilitado;
  crie a conta familiar conforme a seção abaixo.
  As tabelas públicas esperadas e os campos utilizados estão descritos em
  [Schema do Supabase](#schema-do-supabase).
- Os arquivos em `supabase/migrations/` são incrementais e não são executados
  pelo front-end. Revise cada migration contra o estado atual do projeto e
  aplique manualmente pelo SQL Editor somente o que ainda for necessário.
- Para habilitar o perfil e o avatar desta versão, revise e execute o conteúdo
  de `supabase/migrations/20261128190000_perfis_usuario.sql` no SQL Editor. A
  consulta cria `perfis`, o bucket privado `avatares` e as políticas por dono.
- O cliente web usa exclusivamente `VITE_SUPABASE_URL` e a chave pública
  `VITE_SUPABASE_ANON_KEY`. Essas variáveis ficam visíveis no bundle; nunca
  configure `service_role`, secrets de SMTP, `CRON_SECRET` ou `VAPID_PRIVATE_KEY` no app.

## Usuários e convites

O cadastro é fechado por convite. Crie a primeira conta familiar em
**Authentication → Users → Add user** e marque a conta inicial como
administradora, definindo `{"zelo_role":"admin"}` em **User Metadata → App
Metadata**. Somente contas com esse papel podem enviar convites em
**Configurações → Conta e segurança**; a pessoa convidada define a senha no
link recebido. O papel fica em `app_metadata`, que o usuário não pode alterar
por conta própria, e também é validado no servidor pela Edge Function.
Convites criam contas separadas: RLS mantém
os dados de cada conta isolados e não compartilha pacientes, consultas, exames
ou anexos da conta que enviou o convite. A exceção é o convite de acesso
individual feito no cadastro/edição de um paciente: ele vincula a conta
convidada àquele único perfil, pendente até o aceite (ver "Schema do
Supabase").

O envio usa a função Supabase `convidar-usuario`, implantada com verificação JWT
ativa, e precisa dos secrets de runtime `APP_URL` e
`SUPABASE_SERVICE_ROLE_KEY` fornecidos pelo Supabase. A chave administrativa é
usada somente no runtime da função, nunca no navegador. A configuração de SMTP
da Edge Function de lembretes não configura os e-mails de autenticação: defina
um SMTP para Auth em **Authentication → SMTP Settings**. Em
**Authentication → URL Configuration**, configure a URL pública do Zelo como
Site URL e inclua `/convite/aceitar` na lista de Redirect URLs.

Para publicar ou atualizar a função de convites, use o projeto Supabase do
Zelo e mantenha a verificação JWT habilitada:

```sh
supabase functions deploy convidar-usuario --project-ref <project-ref>
```

Configure `APP_URL` em **Edge Functions → Secrets** com a origem pública do
Zelo. Se o app estiver em uma subpasta, inclua o caminho nessa URL. Não use
`--no-verify-jwt` nesta função. O reconvite de conta já existente usa o
template de e-mail **Magic Link** do Auth e a mesma Redirect URL
`/convite/aceitar`; confira esse template em **Authentication → Email
Templates** se quiser ajustar o texto. Para publicar a correção do reconvite
após revogação: republique esta função e depois o front-end; nenhuma
migration nova é necessária.

## Desenvolvimento e qualidade

```sh
npm run lint
npm run format:check
npm test
npm run build
```

O build estático é gerado em `dist/`. Envie o conteúdo dessa pasta para a raiz
do site na Hostinger. Antes disso, execute `npm run build`, ative o HTTPS/SSL
do domínio no hPanel e envie **o conteúdo** de `dist/` para `public_html`
(não a pasta `dist` como subpasta). `public/.htaccess` é copiado para o build
e direciona rotas do `BrowserRouter` para `index.html`. Depois da publicação,
confirme HTTPS e abra uma rota interna e recarregue a página para verificar o
fallback.

### Publicação em subpasta

Por padrão, Vite, BrowserRouter, manifest e service worker usam a raiz (`/`).
Para hospedar, por exemplo, em `/zelo/`:

1. Defina `BASE_PATH=/zelo/` no ambiente de build (por exemplo, em um arquivo
   local `.env.production`, não versionado).
2. Altere `RewriteBase` em `public/.htaccess` para `/zelo/`.
3. Execute `npm run build` e publique o conteúdo de `dist/` dentro da pasta
   `public_html/zelo/`.

Vite usa `BASE_PATH` para gerar os caminhos de assets e do service worker. O
`BrowserRouter` usa `import.meta.env.BASE_URL`, derivado dessa mesma base.

## PWA, instalação e uso offline

- O manifest identifica o app como “Zelo — cuidados da família” e inclui
  ícones de instalação comuns e maskable. Uma nova versão disponível mostra
  uma mensagem no app, com a opção de atualizar ou continuar usando a versão
  aberta.
- O service worker precacheia somente o shell estático do app (HTML, JavaScript,
  CSS, manifest e fontes). Não há cache de respostas Supabase, dados de saúde,
  PDFs, imagens ou arquivos do Storage. Sem conexão, uma tela informa que os
  registros não estão disponíveis; dados anteriores em memória são descartados
  para não parecerem atualizados.
- Em Chrome, Edge e navegadores compatíveis, abra o menu e escolha “Instalar
  app” ou “Adicionar à tela inicial” (o texto varia por navegador). No iPhone
  ou iPad, abra o Zelo no Safari e escolha **Compartilhar → Adicionar à Tela de
  Início → Adicionar**.
- Service workers e instalação PWA exigem HTTPS; `localhost` é a exceção permitida para desenvolvimento. A publicação final deve usar o SSL/HTTPS da Hostinger.
- Web Push pode chegar com o Zelo fechado quando o usuário ativa a inscrição no aparelho; a entrega depende do navegador e do sistema e pode atrasar até cerca de 30 minutos pelo intervalo do cron.

### Ativar notificações Web Push

1. Gere um par de chaves VAPID, por exemplo com `npx web-push generate-vapid-keys --json`, e configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` em **Supabase > Edge Functions > Secrets**. Use um subject de contato, como `mailto:admin@seu-dominio`.
2. Disponibilize a chave pública no build como `VITE_VAPID_PUBLIC_KEY`, no ambiente de build da Hostinger ou em `.env.production` local (não versionado). Ela é pública; a chave privada fica somente nos secrets do Supabase.
3. Revise e execute manualmente `supabase/migrations/20261128220000_web_push_notifications.sql` no SQL Editor. A migration cria tabelas privadas de inscrições e deduplicação e as RPCs usadas pela conta autenticada.
4. Publique a função existente, sem criar outra Edge Function:

   ```sh
   supabase functions deploy enviar-lembretes-email --project-ref <project-ref>
   ```

5. Gere e publique o build estático. Em **Configurações > Lembretes**, ative as notificações em cada aparelho. No iPhone/iPad, instale o Zelo pela opção **Adicionar à Tela de Início** no Safari. Web Push em iPhone/iPad requer iOS/iPadOS 16.4 ou posterior.

O payload push usa Declarative Web Push com uma mensagem genérica, sem dados pessoais ou clínicos. O valor `APP_URL` já configurado nos secrets da função fornece o destino ao tocar na notificação; nenhum secret novo é necessário. O service worker também interpreta o mesmo payload para navegadores que não oferecem suporte declarativo. O envio usa a mesma função do cron de e-mails.

## Schema do Supabase

`src/types/database.types.ts` foi gerado pela Supabase CLI a partir do projeto
Zelo. As tabelas públicas utilizadas são `pacientes`,
`consultas`, `exames`, `anexos`, `configuracoes`, `lembretes_dispensados` e
`perfis`.
Os estados usados pela interface respeitam os enums reais:

- `status_consulta`: `agendado`, `confirmado`, `realizado`, `cancelado`
- `status_exame`: `agendado`, `em_preparo`, `realizado`,
  `aguardando_resultado`, `resultado_disponivel`, `cancelado`
- `lembrete_app_pref`: `nenhum`, `7d`, `24h`, `ambos`
- `tipo_evento`: `consulta`, `exame`
- `janela_lembrete`: `7d`, `24h`

O app pressupõe que RLS esteja ativo e que as políticas restrinjam cada linha
ao usuário autenticado. A configuração esperada do bucket `anexos` é privada,
com tipos PDF, JPEG, PNG, WebP e HEIC e limite de 10 MiB por arquivo; as
políticas do Storage devem limitar objetos à pasta do usuário. A Etapa 8 não
executa testes contra um projeto Supabase conectado; confirme essas
configurações manualmente antes de usar dados reais. O schema de lembretes por
e-mail acrescenta
`configuracoes.email_lembretes_ativo`, `configuracoes.email_destino` e
`lembretes_email_enviados`; a migration documental correspondente está em
`supabase/migrations/20261128020000_email_reminders.sql`. Ela não é executada
pelo front-end. Revise e aplique-a manualmente somente se essas colunas e tabela
ainda não existirem.

A migration `supabase/migrations/20261128220000_web_push_notifications.sql` acrescenta tabelas e RPCs de Web Push. Aplique-a manualmente seguindo as instrucoes da secao Ativar notificacoes Web Push acima. A migration `supabase/migrations/20261129200000_grant_reminder_function_access.sql` concede ao papel `service_role` apenas os privilegios de banco necessarios para a Edge Function ler eventos e configuracoes e gravar a deduplicacao.

A migration `supabase/migrations/20261203220000_patient_shared_access.sql`
cria o vínculo opcional de uma conta a um único paciente e uma fila privada de
solicitações. A migration
`supabase/migrations/20261204090000_exam_cancelled_status.sql` acrescenta o
status `cancelado` ao enum real de exames, pois esse enum não permitia registrar
um cancelamento aprovado sem apagar o evento ou classificá-lo incorretamente.
Por último,
`supabase/migrations/20261204100000_patient_access_approval.sql` restringe a
inserção direta na fila e acrescenta RPCs para enviar solicitações e aprová-las
ou recusá-las. A aprovação aplica a alteração no perfil/agenda e atualiza o
estado do pedido na mesma transação. A migration
`supabase/migrations/20261222180000_patient_access_lifecycle.sql` fecha o ciclo
de vida do vínculo: ele nasce **pendente** no envio do convite (sem leitura de
nenhum dado pela RLS), só fica **ativo** quando o paciente aceita, define a
própria senha e a ativação é registrada no banco pela RPC
`ativar_acesso_paciente`; e a revogação passa a ser feita pela RPC
transacional `revogar_acesso_paciente`, que corta a leitura e encerra as
solicitações pendentes daquele paciente como rejeitadas. Vínculos criados
antes dessa migration só são considerados aceitos no backfill se a conta já
tinha confirmado o e-mail e concluído a definição de senha
(`zelo_invite_pending` desligado); quem só recebeu ou clicou no convite
continua pendente. As migrations são incrementais e
devem ser revisadas e aplicadas manualmente, nesta ordem; o frontend nunca as
executa. Não publique a Edge Function de convite vinculado nem habilite convites
antes de aplicar e validar as migrations no projeto Supabase. Depois de
aplicar a migration do ciclo de vida, republique a Edge Function
`convidar-usuario` (ela passa a registrar o e-mail convidado e a reenviar
convites pendentes) e só então publique o frontend novo, que já consulta as
colunas e RPCs dessa migration.

Contas vinculadas consultam apenas o perfil do paciente e suas consultas e
exames via RLS, e somente depois de aceitar o convite. Podem propor
alterações de perfil e de compromissos, **inclusões** de novas consultas e
exames e **cancelamentos** de compromissos — sempre como solicitação: os dados
oficiais só mudam depois da aprovação do master, e pedido pendente não altera
nada. Anexos e PDFs não são
compartilhados. Convites usam `app_metadata.zelo_role = 'admin'` na Edge
Function; o cliente não concede permissões administrativas.

O master gerencia os convites em **Pacientes → Convites e acessos
individuais**: vê cada vínculo como aguardando aceite, ativo ou revogado,
reenvia convite pendente (admin) e revoga o acesso com confirmação — revogar
encerra também as solicitações pendentes do paciente. "Convite expirado" não
é um estado exibido: o Supabase Auth não expõe a expiração do link ao
front-end, então um link vencido continua como "aguardando aceite" até o
reenvio gerar um novo. Reconvidar um paciente cujo acesso foi revogado (ou
cujo e-mail já pertence a uma conta existente e confirmada) também funciona
pelo cadastro/edição do paciente: como o Supabase Auth recusa um novo convite
para usuário já registrado, a Edge Function cria um vínculo pendente novo
para a conta existente e envia um link de acesso (magic link) pelo SMTP do
Auth para `/convite/aceitar`; o paciente confirma por esse link — sem
precisar definir a senha de novo — e só então o vínculo ativa e a leitura
volta. O mesmo caminho vale para reenviar um convite pendente cuja conta já
confirmou o e-mail. A conta do paciente vê apenas o portal **Meu perfil e
agenda** (sem menu do master nem Configurações); rotas do master redirecionam
para o portal, e a RLS continua sendo a barreira real dos dados.

A migration `20261128190000_perfis_usuario.sql` acrescenta a tabela `perfis` e
o bucket privado `avatares`, com RLS e políticas de Storage que isolam cada
perfil e cada arquivo pelo `auth.uid()`. Avatares são exibidos por URL assinada
temporária; não torne esse bucket público.

Para atualizar os tipos após uma migration aprovada, gere-os manualmente e
revise o diff:

```sh
npx supabase gen types typescript --project-id <project-ref> --schema public > src/types/database.types.ts
```

O front-end não aplica migrations automaticamente.

### Exportação local dos dados

Em **Configurações → Dados e privacidade → Exportar meus dados**, o app gera
um JSON local com os registros de pacientes, consultas, exames e metadados dos
anexos da conta autenticada. Os arquivos armazenados, caminhos do Storage,
URLs assinadas e credenciais não são incluídos. O backup contém informações
sensíveis de saúde: guarde-o em local seguro e protegido.

### Verificações manuais de segurança

Antes de produção, no projeto Supabase real:

1. Confirme RLS ativo em todas as tabelas públicas usadas pelo app e políticas
   de leitura/escrita que limitem cada linha a `auth.uid()`.
2. Teste com duas contas: uma não deve conseguir ler, alterar ou exportar os
   registros da outra. Verifique também permissões SQL e respostas de acesso
   negado (incluindo `42501`).
3. Confirme que `anexos` é privado, que as políticas do Storage limitam os
   objetos à pasta do usuário e que URLs assinadas expiram e não funcionam
   para outra conta.
4. Confirme que secrets de SMTP, `CRON_SECRET`, `VAPID_PRIVATE_KEY` e `service_role` existem somente
   nos secrets/Vault do Supabase; o bundle do navegador deve conter apenas a
   chave pública `anon`/publishable.
5. Antes de habilitar o acesso individual, aplique manualmente as quatro
   migrations de compartilhamento na ordem documentada e republique a Edge
   Function `convidar-usuario`. Com duas contas,
   confirme que a conta do paciente só lê o próprio perfil e os eventos
   vinculados, não lê anexos nem registros de outra conta e não consegue gravar
   diretamente no perfil ou na agenda oficial. Confirme também que, **antes do
   aceite** (convite enviado, senha ainda não definida), a conta convidada não
   lê perfil, consultas, exames nem solicitações — o vínculo pendente não
   concede leitura.
6. Valide o ciclo de solicitação: envio como paciente, revisão como master,
   recusa sem alterar dados oficiais e aprovação que altera evento/perfil e
   encerra o pedido na mesma transação. Teste também alterações repetidas para
   o mesmo perfil/evento e cancelamento de consulta e exame.
7. Confirme que o convite só é enviado quando `app_metadata.zelo_role` é
   `admin`, que um paciente sem vínculo não acessa os dados e que revogar o
   vínculo pela interface (Pacientes → Convites e acessos individuais) remove
   imediatamente o acesso pela RLS e encerra as solicitações pendentes do
   paciente como rejeitadas. Teste também o reenvio de convite pendente, o
   aceite ativando o vínculo e a navegação restrita do paciente (sem menu do
   master; rotas do master redirecionando para o portal). Teste ainda o
   reconvite após revogação: revogue, convide o mesmo paciente de novo pelo
   cadastro/edição, confirme que chega o link de acesso, que antes do aceite
   a conta não lê nada e que, depois de confirmar pelo link, o vínculo volta
   a ativo sem definir a senha de novo.

## Etapa 2

- Pacientes podem ser cadastrados, editados, arquivados e reativados; não há
  exclusão de pacientes.
- Consultas e exames têm filtros por paciente, status e período, formulários,
  detalhes e atualização de status. Alterações relevantes removem apenas os
  lembretes dispensados do próprio usuário para que sejam recalculados.
- Anexos PDF e imagens são enviados ao bucket privado no caminho
  `{user_id}/{tipo}/{id}/arquivo`. Imagens são comprimidas no navegador e
  arquivos podem ser visualizados ou baixados por URL assinada válida por
  60 segundos.
- O horário de `datetime-local` é convertido e exibido no fuso
  `America/Sao_Paulo`.

O telefone do paciente é opcional. Quando preenchido, é validado como número
brasileiro com DDD e normalizado para dígitos com o código `55`.

## Etapa 3

- O dashboard reúne compromissos dos próximos sete dias, resumo mensal por tipo
  e alertas de consultas sem recomendações e exames aguardando resultado.
- No resumo, exames com resultado disponível contam como realizados; estados
  não concluídos contam como pendentes, exceto registros cancelados.
- O schema não identifica anexos que sejam especificamente resultados. Por
  isso, o alerta de exames realizados verifica se o campo `laudo` está
  preenchido e não afirma que falta um arquivo de resultado.
- O calendário apresenta mês em pt-BR, usa as cores dos pacientes e troca a
  grade por uma agenda em telas pequenas. Os links para PDF passam mês e
  paciente selecionados.
- As mensagens para WhatsApp permanecem como espaço reservado; a tela PDF da
  etapa seguinte fornece compartilhamento manual por link.
- Não houve alteração de schema, políticas ou dados no Supabase nesta etapa.

## Etapa 4

- A tela PDF mensal filtra por mês, ano e paciente, com prévia HTML responsiva
  dos eventos; sem seleção de paciente, agrupa por paciente e ordena cada
  grupo cronologicamente.
- A exportação A4 paisagem é gerada localmente no navegador usando
  `@react-pdf/renderer`, carregado sob demanda. O arquivo não inclui outros
  dados de saúde além dos campos listados na prévia. O chunk grande do
  renderer também fica fora do precache do PWA, sendo baixado só quando o PDF
  é solicitado; gerar PDFs offline pode não estar disponível até que a rede
  esteja acessível.
- O atalho de WhatsApp abre somente uma mensagem textual genérica. O PDF não é
  anexado automaticamente; deve ser baixado e anexado manualmente.

## Etapa 5 — lembretes

- Lembretes no app usam janelas de 7 dias e 24 horas. Com a preferência
  `ambos`, a janela de 7 dias termina quando começa a de 24 horas. Lembretes
  lidos e adiados são persistidos em `lembretes_dispensados`; adiar suspende o
  aviso por uma hora sem alterar o evento.
- A migration
  `supabase/migrations/20261128021000_reminder_state_permissions.sql` documenta
  os grants e policies RLS de leitura/inserção/atualização necessários para as
  ações de lembrete. Revise as policies existentes no Supabase antes de
  aplicá-la manualmente; ela não foi aplicada remotamente.
- Notificações push exigem permissão explícita e inscrição por aparelho. O payload e o texto do aviso são genéricos; a deduplicação de envios fica no Supabase. Com Web Push habilitado, a função existente pode enviar avisos com o app fechado, sujeito ao navegador, sistema operacional e intervalo do cron.
- E-mails são enviados por uma Edge Function Supabase chamada por pg_cron. O
  conteúdo inclui apenas tipo, paciente, data e hora; a tela de histórico mostra
  somente tipo e datas. O disparo depende do Supabase e do SMTP estarem ativos.

### Ativar lembretes por e-mail no Supabase

Execute estas etapas manualmente no projeto Supabase. Confira antes se as
colunas e a tabela da migration já existem; não reaplique DDL em um schema que
já as tenha. A aplicação não executa migrations nem configura cron
automaticamente.

1. No Dashboard do Supabase, habilite as extensões `pg_cron` e `pg_net`
   (ou execute no SQL Editor, se ainda não estiverem habilitadas):

   ```sql
   create extension if not exists pg_cron with schema pg_catalog;
   create extension if not exists pg_net with schema extensions;
   ```

2. Crie no Vault os segredos usados pelo agendamento: URL do projeto e o mesmo
   valor aleatório forte que será usado como `CRON_SECRET` da função. Faça isso
   diretamente no SQL Editor e não salve os valores em arquivos ou no
   repositório:

   ```sql
   select vault.create_secret(
     'https://<project-ref>.supabase.co',
     'zelo_project_url'
   );
   select vault.create_secret(
     '<valor-aleatorio-forte>',
     'zelo_cron_secret'
   );
   ```

3. Configure os secrets de runtime da Edge Function pelo Supabase CLI; substitua
   os valores localmente e nunca os coloque no `.env` do Vite:

   ```sh
   supabase secrets set \
     SMTP_HOST=<servidor-smtp> \
     SMTP_PORT=465 \
     SMTP_USER=<usuario-smtp> \
     SMTP_PASS=<senha-smtp> \
     SMTP_FROM=<remetente> \
     APP_URL=https://<url-do-zelo> \
     CRON_SECRET=<mesmo-valor-aleatorio-do-vault>
   ```

   O SMTP deve usar a porta **465** com TLS. `SUPABASE_URL` e
   `SUPABASE_SERVICE_ROLE_KEY` são disponibilizadas pelo ambiente da função;
   a `service_role` permanece somente no runtime da Edge Function.

4. Implante a função. Como ela valida `x-cron-secret` no próprio handler, a
   verificação JWT da plataforma precisa ser desativada para esta função:

   ```sh
   supabase functions deploy enviar-lembretes-email --no-verify-jwt
   ```

5. Agende a execução a cada 30 minutos pelo SQL Editor. O horário mínimo de
   cada conta é verificado pela função, no fuso de São Paulo; o envio pode
   acontecer até cerca de 30 minutos depois desse horário:

   ```sql
   select cron.schedule(
     'zelo-lembretes-email',
     '*/30 * * * *',
     $$
       select net.http_post(
         url := (
           select decrypted_secret
           from vault.decrypted_secrets
           where name = 'zelo_project_url'
           limit 1
         ) || '/functions/v1/enviar-lembretes-email',
         headers := jsonb_build_object(
           'Content-Type', 'application/json',
           'x-cron-secret', (
             select decrypted_secret
             from vault.decrypted_secrets
             where name = 'zelo_cron_secret'
             limit 1
           )
         ),
         body := '{}'::jsonb
       );
     $$
   );
   ```

   Se o job `zelo-lembretes-email` já existe, não execute `cron.schedule` de
   novo. Altere somente a frequência do job atual no SQL Editor:

   ```sql
   reset role;

   select cron.alter_job(jobid, schedule := '*/30 * * * *')
   from cron.job
   where jobname = 'zelo-lembretes-email';

   select jobname, schedule, active
   from cron.job
   where jobname = 'zelo-lembretes-email';
   ```

   O resultado deve mostrar `*/30 * * * *`. `cron.alter_job` mantém o comando
   e os secrets atuais do job.

   Para revisar ou remover o agendamento, consulte `cron.job` e use
   `cron.unschedule(jobid)` com o `jobid` correspondente. Não inclua o valor do
   segredo em logs, mensagens ou no código do cliente.

6. Teste manualmente invocando a função com `x-cron-secret` autorizado e
   confira o recebimento no endereço configurado. O envio SMTP real não foi
   testado neste ambiente, que não possui acesso às credenciais do serviço.

## Erros 403 ao carregar dados

Os erros PostgREST `42501 permission denied for table ...` indicam falta de
privilégios SQL para o papel `authenticated`. As migrations
`20261128011800_grant_select_pacientes_authenticated.sql` e
`20261128012400_grant_select_consultas_exames_authenticated.sql` concedem
`SELECT` nas três tabelas. A migration
`20261128013100_grant_required_dml_authenticated.sql` concede somente as
operações usadas pelo app: inserir/atualizar pacientes, consultas e exames;
ler/inserir/excluir metadados de anexos; e excluir lembretes dispensados.
Esses grants não alteram dados nem políticas: as políticas RLS continuam
restringindo as linhas ao usuário autenticado.

Revise e aplique as migrations manualmente no Supabase em ordem antes de
testar novamente. O front-end não aplica migrations automaticamente.
