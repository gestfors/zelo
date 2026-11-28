# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite, React, TypeScript strict, Tailwind CSS, shadcn/ui, React Router com BrowserRouter, TanStack Query, Supabase (Postgres, Auth e Storage), date-fns, Lucide React, Sonner, @react-pdf/renderer, browser-image-compression, vite-plugin-pwa, Vitest e Testing Library. Build estático para hospedagem na Hostinger.

## Users

Familiar/cuidador que organiza e acompanha consultas médicas e exames dos pais
idosos. Os pais são beneficiários do cuidado e, conforme confirmado pelo
usuário, não operam a interface diretamente.

## Product Purpose

Organizar e acompanhar os cuidados de saúde dos pais em um webapp de uso familiar. Sucesso significa facilitar a consulta das informações e o acompanhamento de consultas e exames.

## Positioning

Ferramenta privada de uso familiar dedicada à organização dos cuidados de
saúde dos pais idosos. Um diferencial competitivo além desse foco não foi
definido.

## Operating Context

Uso por familiar/cuidador, em português do Brasil e em dispositivos móveis ou
desktop. A interface deve ser simples, acolhedora e responsiva; os pais idosos
são os beneficiários dos cuidados, não operadores diretos do app.

## Capabilities and Constraints

- O app organiza pacientes, consultas, exames, anexos, configurações e lembretes.
- A conta tem perfil editável com nome e avatar; o e-mail de autenticação é somente leitura. O sidebar mostra o perfil e a ação de sair.
- Na barra superior, somente o atalho de notificações permanece; rotas extras no mobile ficam no menu inferior “Mais”.
- A aplicação e o build são estáticos; hospedagem prevista na Hostinger.
- Supabase fornece banco de dados, autenticação e armazenamento. O acesso aos dados deve respeitar RLS e o armazenamento privado.
- Não usar servidor próprio, SSR, serviços pagos ou backend próprio; as únicas funções de backend permitidas são as Edge Functions Supabase `enviar-lembretes-email` e `convidar-usuario`.
- O cadastro é somente por convite de usuário com `app_metadata.zelo_role = admin`. A autorização é validada na interface e na Edge Function. A pessoa convidada cria uma conta separada e não herda nem compartilha dados da conta que enviou o convite.
- WhatsApp é somente por link manual `wa.me` com mensagem preenchida.
- Lembretes são calculados no front-end enquanto o app está aberto; não há garantia de disparo com o app fechado.
- PDFs são gerados no navegador.
- A chave `service_role` nunca pode ser incluída no front-end.
- Dados de saúde são sensíveis e não podem aparecer em logs, analytics, mensagens de erro ou notificações do navegador.
- Datas de consultas e exames são armazenadas como `timestamptz`; conversões devem centralizar o fuso `America/Sao_Paulo`.
- O schema conceitual Supabase e o bucket privado `anexos` já existem. Inspecionar o schema real antes de alterá-lo; usar migration incremental se necessária, sem aplicar migrations automaticamente pelo front-end.
- Não implementar funcionalidades de etapas futuras antes da hora.

## Brand Commitments

- Nome do app: Zelo.
- Título: “Zelo — cuidados da família”.
- Nome curto do PWA: “Zelo”.
- Descrição: “Organize consultas, exames e lembretes de saúde da sua família.”
- Idioma da interface: português do Brasil.
- Tom acolhedor para uso familiar.
- Cores de identidade: coral `#E06853` e verde-sálvia `#A8C5B8`.
- Tipografia: Plus Jakarta Sans.

## Evidence on Hand

O briefing do produto e os nomes conceituais das tabelas Supabase foram fornecidos. O schema real deve ser inspecionado antes de implementar acesso ao banco. Não foram fornecidos logotipo, dados de demonstração ou depoimentos.

## Product Principles

- Facilitar a organização familiar de consultas e exames.
- Tratar informações de saúde com privacidade e cuidado.
- Manter tarefas e linguagem simples para uso cotidiano.
- Ser honesto sobre limites de lembretes e serviços externos.

## Accessibility & Inclusion

- O operador principal é um familiar/cuidador, não os pais idosos diretamente.
- Manter texto legível, linguagem clara e navegação acessível em telas móveis e
  desktop para apoiar o uso cotidiano da família.
