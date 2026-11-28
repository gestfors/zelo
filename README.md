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

As seis tabelas públicas consultadas têm RLS ativo e políticas limitadas ao
usuário autenticado. O bucket `anexos` é privado, aceita PDF, JPEG, PNG, WebP e
HEIC e está configurado com limite de 10 MiB por arquivo. As policies do
Storage também limitam os objetos à pasta do usuário. Nenhum schema, policy ou
bucket foi alterado nesta etapa.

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
  paciente selecionados; a geração do documento permanece para uma próxima
  etapa.
- As seções de lembretes do app e de mensagens para WhatsApp permanecem como
  espaços reservados.
- Não houve alteração de schema, políticas ou dados no Supabase nesta etapa.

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
