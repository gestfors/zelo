# Zelo

Webapp familiar para organizar consultas, exames e lembretes de saúde.

## Requisitos

- Node.js `>=22.12.0`
- npm
- Projeto Supabase com Auth configurado

## Configuração local

1. Copie `.env.example` para `.env.local`.
2. No painel do Supabase, abra **Project Settings → API** e informe a URL do
   projeto e a chave pública `anon`/publishable:

   ```dotenv
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-publica
   ```

   Nunca use nem exponha a chave `service_role` no front-end.

3. Instale as dependências e inicie o Vite:

   ```sh
   npm install
   npm run dev
   ```

## Usuário de acesso

O app não oferece cadastro público. Crie o usuário familiar no painel do
Supabase em **Authentication → Users → Add user**, definindo e-mail e senha.
Use essa conta para entrar no Zelo.

## Desenvolvimento e qualidade

```sh
npm run lint
npm run format:check
npm test
npm run build
```

O build estático é gerado em `dist/`. Envie o conteúdo dessa pasta para a raiz
do site na Hostinger. `public/.htaccess` é copiado para o build e direciona
rotas do `BrowserRouter` para `index.html`.

### Publicação em subpasta

Por padrão, Vite, BrowserRouter e PWA usam a raiz (`/`). Para hospedar, por
exemplo, em `/zelo/`:

1. Altere `appBase` em `vite.config.ts` para `'/zelo/'`.
2. Altere `RewriteBase` em `public/.htaccess` para `/zelo/`.
3. Gere novamente o build e publique o conteúdo de `dist/` dentro dessa
   subpasta.

O `BrowserRouter` usa `import.meta.env.BASE_URL`, derivado da configuração
`base` do Vite.

## Schema do Supabase

`src/types/database.types.ts` foi gerado pela Supabase CLI a partir do projeto
Zelo e conferido com o schema remoto. As tabelas públicas são `pacientes`,
`consultas`, `exames`, `anexos`, `configuracoes` e `lembretes_dispensados`.
Os estados usados pela interface respeitam os enums reais:

- `status_consulta`: `agendado`, `confirmado`, `realizado`, `cancelado`
- `status_exame`: `agendado`, `em_preparo`, `realizado`,
  `aguardando_resultado`, `resultado_disponivel`
- `lembrete_app_pref`: `nenhum`, `7d`, `24h`, `ambos`
- `tipo_evento`: `consulta`, `exame`
- `janela_lembrete`: `7d`, `24h`

As tabelas públicas consultadas têm RLS ativo e políticas limitadas ao usuário
autenticado. O schema de lembretes por e-mail acrescenta
`configuracoes.email_lembretes_ativo`, `configuracoes.email_destino` e
`lembretes_email_enviados`; a migration documental correspondente está em
`supabase/migrations/20261128020000_email_reminders.sql`. Ela não é executada
pelo front-end nem foi aplicada remotamente por este trabalho. O bucket
`anexos` é privado, aceita PDF, JPEG, PNG, WebP e HEIC e está configurado com
limite de 10 MiB por arquivo. As policies do Storage também limitam os objetos
à pasta do usuário.

Para atualizar os tipos após uma migration aprovada, gere-os manualmente e
revise o diff:

```sh
npx supabase gen types typescript --project-id <project-ref> --schema public > src/types/database.types.ts
```

O front-end não aplica migrations automaticamente.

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
- Notificações do navegador exigem permissão explícita e são avaliadas somente
  com o app aberto. O conteúdo é genérico. Se o navegador não permitir
  persistência local, a deduplicação vale apenas enquanto a aba estiver aberta.
  Não há Web Push e notificações com o app fechado não são garantidas.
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

5. Agende a execução horária pelo SQL Editor. O horário mínimo de cada conta é
   verificado pela função, no fuso de São Paulo; com frequência horária, o
   envio pode acontecer até cerca de uma hora depois desse horário:

   ```sql
   select cron.schedule(
     'zelo-lembretes-email',
     '0 * * * *',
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
