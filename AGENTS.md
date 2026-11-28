# Projeto Zelo

## Objetivo

Zelo é um webapp particular, de uso familiar, para organizar e acompanhar consultas médicas e exames dos meus pais. A interface deve ser simples, acolhedora, responsiva e estar em português do Brasil.

Nome do app: Zelo
Título: Zelo — cuidados da família
Nome curto do PWA: Zelo
Descrição: Organize consultas, exames e lembretes de saúde da sua família.

## Stack

- Vite, React e TypeScript strict.
- Tailwind CSS e shadcn/ui.
- React Router com BrowserRouter.
- TanStack Query para dados remotos e cache.
- React Hook Form e Zod para formulários e validação.
- Supabase: Postgres, Auth e Storage.
- date-fns para datas; centralizar a lógica de fuso horário em utilitários.
- Lucide React e Sonner.
- @react-pdf/renderer para criar PDFs no navegador.
- browser-image-compression para otimizar imagens antes do upload.
- vite-plugin-pwa para recursos PWA.
- Vitest e Testing Library para testes.

Antes de instalar bibliotecas, verifique se já existe uma dependência que resolva o caso. Prefira dependências gratuitas e open source.

## Restrições de custo e hospedagem

- O app deve ser estático: o build final deve gerar a pasta dist para hospedagem na Hostinger.
- Não usar SSR, servidor próprio, funções pagas ou serviços pagos.
- O banco e o armazenamento ficam no Supabase. O uso gratuito depende dos limites e termos vigentes do Supabase.
- WhatsApp somente por link manual wa.me, com mensagem preenchida; não usar API do WhatsApp.
- Não usar backend próprio. As únicas Edge Functions permitidas no Supabase são
  `enviar-lembretes-email` (pg_cron para e-mail e Web Push) e `convidar-usuario` (convites Auth). Web Push usa a função existente, sem criar outra.
- Lembretes devem ser calculados pelo front-end quando o app estiver aberto. Não prometer lembretes confiáveis com o app fechado.
- PDF gerado localmente no navegador.
- Nunca incluir a chave service_role no front-end. Usar somente VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY; a proteção dos dados depende de RLS correto.

## Supabase já criado

As tabelas e o bucket privado "anexos" já foram criados no Supabase usando o SQL fornecido anteriormente. Antes de alterar o banco, confira o schema existente. Não recrie enums, tabelas, políticas ou bucket sem necessidade.
Se for preciso ajustar o schema, crie uma nova migration SQL incremental em supabase/migrations/ e explique o motivo. Nunca substituir ou apagar dados existentes.
O front-end não deve tentar aplicar migrations automaticamente. Convites só podem ser enviados por usuários cujo `app_metadata.zelo_role` seja `admin`; essa autorização deve ser validada também no servidor. Nunca usar `user_metadata` para conceder papel administrativo.

Tabelas existentes:

- pacientes
- consultas
- exames
- anexos
- configuracoes
- lembretes_dispensados

O bucket "anexos" é privado. Caminho esperado: {user_id}/{tipo}/{id}/arquivo.

## Segurança e privacidade

- Dados de saúde são sensíveis. Não registrar dados pessoais ou clínicos no console, analytics ou mensagens de erro.
- RLS deve estar ativo em todas as tabelas públicas.
- Acesso somente aos registros do usuário autenticado.
- Nunca confiar somente na validação do front-end; respeitar RLS e validar os dados.
- Usar URLs assinadas e temporárias para visualizar ou baixar anexos privados.
- Notificações do navegador devem usar texto genérico, sem nome, diagnóstico, exame ou outra informação médica.
- Não armazenar credenciais ou dados secretos no repositório.
- Não exibir informações de saúde em notificações de lock screen.

## Edge Functions, lembretes e convites

- Backend próprio não é permitido. As exceções são duas Edge Functions do Supabase: `supabase/functions/enviar-lembretes-email`, chamada por pg_cron para Web Push e e-mail via SMTP da Hostinger; e `supabase/functions/convidar-usuario`, protegida por JWT para convites do Supabase Auth.
- Credenciais SMTP, CRON_SECRET e service_role existem SOMENTE como secrets da Edge Function/Vault; jamais no front-end, no repositório ou no .env do app.
- O dialog de lembretes e avisos locais são calculados no front-end com o app aberto. Web Push e e-mail podem funcionar com o app fechado pela função existente, via pg_cron, sujeitos ao navegador, sistema operacional e intervalo do cron.
- E-mails de lembrete contêm apenas tipo, paciente, data e hora, sem dados clínicos, preparo ou local.
- Cada convite cria uma conta separada; os dados entre contas não são compartilhados.
- Tabelas adicionais: lembretes_email_enviados e lembretes_push_enviados (deduplicação, escrita só pela Edge Function), push_subscriptions (inscrições protegidas, sem acesso direto pelo cliente). configuracoes ganhou email_lembretes_ativo e email_destino.

## Regras de datas e lembretes

- Consultas e exames usam data_hora timestamptz no banco.
- Criar utilitários centralizados para converter entre horário local de São Paulo e ISO UTC, e para exibição em America/Sao_Paulo.
- Ter cuidado especial ao converter valores de inputs datetime-local; não interpretar uma data/hora local como UTC.
- Lembretes configuráveis: nenhum, 7 dias, 24 horas ou ambos.
- Lembretes são calculados localmente enquanto o app está aberto. Se o app estiver fechado, não há garantia de disparo.
- Reagendar ou cancelar um evento deve invalidar/recalcular lembretes relacionados.

## Modelo de dados conceitual existente

- pacientes: id, user_id, nome, data_nascimento, telefone, convenio, observacoes, cor, ativo, created_at
- consultas: id, user_id, paciente_id, medico, especialidade, local, data_hora, status, recomendacoes, proxima_consulta_sugerida, medicamentos, lembrete_app, whatsapp_enviado_em, created_at
- exames: id, user_id, paciente_id, nome_exame, medico_solicitante, local, data_hora, status, preparo, laudo, lembrete_app, whatsapp_enviado_em, created_at
- anexos: id, user_id, tipo, referencia_id, storage_path, nome_original, mime_type, tamanho, created_at
- configuracoes: user_id, template_whatsapp, horario_lembrete, notificacoes_ativas
- lembretes_dispensados: id, user_id, tipo_evento, evento_id, janela, dispensado_ate, lido_em

Use os nomes e enums reais encontrados no banco. Não presuma que o schema conceitual substitui a inspeção do schema existente.

## Organização de código sugerida

- src/app: rotas, providers e layout.
- src/features/pacientes
- src/features/consultas
- src/features/exames
- src/features/calendario
- src/features/lembretes
- src/features/pdf
- src/features/configuracoes
- src/components/ui
- src/lib: cliente Supabase, datas, formatadores e utilitários.
- src/types

## Padrões de implementação

- TypeScript strict; evitar any.
- Validar formulários com Zod.
- Acesso a dados organizado em hooks/APIs por funcionalidade, usando TanStack Query.
- Estados de carregamento, vazio e erro em todas as telas de dados.
- Interface mobile-first, acessível e confortável de ler.
- Confirmar ações destrutivas.
- Não implementar funcionalidades de etapas futuras antes da hora.
- Criar testes para lógica importante.
- Ao terminar cada etapa, resumir arquivos e mudanças, comandos de teste/build executados e eventuais pendências.

## Design system do Zelo

Direção visual: acolhedora, clara, moderna e confiável; evitar aparência fria de sistema hospitalar.

### Cores

- Coral principal: #E06853. Usar em ações primárias e destaques pontuais.
- Verde sálvia claro: #A8C5B8. Usar como apoio visual, não como texto pequeno sobre fundo branco.
- Fundo geral: #FAF9F6.
- Superfície/cards: #FFFFFF.
- Texto principal: #293431.
- Texto secundário: #68736F.
- Bordas: #E5E8E5.
- Fundos de apoio sugeridos: sálvia clara #EEF3F0 e coral claro #F9E8E4.
- Estados: sucesso #477A62, atenção #A66A20 e erro #B5473B.
- Verificar contraste WCAG; não usar coral ou sálvia claros como texto pequeno sem contraste suficiente. Em botões, usar texto com contraste validado; criar variantes mais escuras se necessário.

### Tipografia

- Preferir Plus Jakarta Sans, sans-serif, moderna e legível.
- Fornecer fallback de fontes de sistema sem serifa.
- Texto padrão confortável, aproximadamente 16px; manter hierarquia clara e evitar pesos muito finos.
- Não depender de uma fonte remota para que o app funcione; se usar Google Fonts, fornecer fallback local/de sistema.

### Componentes

- Botões, cards, inputs e diálogos devem ter aparência consistente, foco visível e estados hover, active, disabled e loading.
- Usar cantos arredondados moderados: aproximadamente 12px em cards e 8px em inputs/botões.
- Usar Lucide React com traço consistente.
- Status devem incluir rótulo textual ou ícone, não depender exclusivamente de cor.
- Manter boa legibilidade, alvos de toque adequados e contraste acessível em telas pequenas.
- Centralizar tokens no tema/CSS variables do Tailwind; evitar espalhar valores hex diretamente pelos componentes.
