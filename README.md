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

O schema Zelo documentado inclui as tabelas `pacientes`, `consultas`, `exames`,
`anexos`, `configuracoes` e `lembretes_dispensados`, além do bucket privado
`anexos`. A CLI autenticada encontrou dois projetos, mas nenhum deles contém
essas tabelas no schema `public`; não foi possível identificar com segurança o
projeto Supabase do Zelo. Nenhuma tabela, enum, policy ou bucket foi alterado.

Por isso, `src/types/database.types.ts` está intencionalmente sem definições de
tabelas ou enums. Depois de confirmar o `project-ref` correto, gere os tipos sem
editar o banco:

```sh
npx supabase gen types typescript --project-id <project-ref> --schema public > src/types/database.types.ts
```

Confira o arquivo gerado contra o schema real antes de implementar consultas.
O acesso a dados e os demais módulos funcionais ainda não fazem parte desta
etapa.
