# Peddi - Pedidos, Cardápio e Entregas para Negócios de Alimentação

> Sistema Web para pizzarias, hamburguerias, sorveterias, restaurantes, marmitarias e outros
> negócios de alimentação gerenciarem cardápio, pedidos e entregas, com painéis para
> estabelecimento, cliente e entregador e confirmação de entrega por código.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
![Disciplina](https://img.shields.io/badge/IFPB-Programação_para_Web_2-2E7D32)
![Etapa](https://img.shields.io/badge/etapa-Projeto_1.2_(Next.js_+_Supabase)-00838F)

![Prévia do Peddi](preview.png)

🔗 **Veja o sistema no ar (Projeto 1.2 — Next.js + Supabase):** [peddi-ten.vercel.app](https://peddi-ten.vercel.app)  
📐 **Protótipo navegável (Etapa inicial — GitHub Pages):** [josehenrique26.github.io/peddi](https://josehenrique26.github.io/peddi/)

---

## Ideia, Objetivo Principal & Público-Alvo

- **Ideia & Objetivo:** Centralizar em um único sistema o cardápio digital, o recebimento
  de pedidos e o controle das entregas de pequenos negócios de alimentação, sem depender
  de comissões de grandes plataformas de delivery. O Peddi é configurável: cada
  estabelecimento define seu nome, tipo de negócio, categorias e produtos.
- **Público-Alvo:**
  - **Estabelecimento (empresa):** donos e atendentes de pizzarias, hamburguerias,
    sorveterias, restaurantes, marmitarias e deliveries de pequeno porte;
  - **Cliente:** pessoas que desejam pedir de forma rápida e acompanhar o andamento do pedido;
  - **Entregador:** profissionais que realizam as entregas do estabelecimento.
- **Problema:** Pedidos recebidos por WhatsApp e telefone geram erros de anotação, perda de
  pedidos, cardápios desatualizados, falta de controle sobre quem entregou o quê e
  dificuldade de confirmar que o pedido chegou ao cliente. As grandes plataformas resolvem
  parte disso, mas cobram taxas altas, o que pesa para quem tem margem pequena.
- **Solução & Valor:** Interface Web simples com três perfis. O estabelecimento gerencia o
  cardápio e o fluxo dos pedidos, o cliente faz o pedido e acompanha o status, e o
  entregador seleciona até 3 pedidos por viagem. A entrega só é concluída quando o
  entregador informa o **código de confirmação** exibido na tela do cliente.

### Como o Peddi se adapta a cada negócio

O fluxo de pedido e de entrega é o mesmo; o que muda é o cardápio, definido pelo estabelecimento.

| Negócio | Exemplos de categorias | Exemplos de produtos |
| ------- | ---------------------- | -------------------- |
| Pizzaria | Salgadas, Doces, Bebidas | Calabresa, Margherita, Brownie |
| Hamburgueria | Lanches, Porções, Bebidas | Cheeseburger, Batata frita |
| Sorveteria | Sorvetes, Açaí, Casquinhas | Açaí 500 ml, Casquinha dupla |
| Restaurante | Pratos, Sobremesas, Bebidas | Prato do dia, Mousse |
| Marmitaria | Marmitas, Acompanhamentos, Bebidas | Marmita média, Suco natural |

> Escopo do Projeto 1.1: **um estabelecimento por instalação**, configurável. O modelo de
> dados do Projeto 1.2 já nasce preparado (`establishments`) para evoluir a vários
> estabelecimentos.

### Perfis de usuário

| Perfil | O que pode fazer |
| ------ | ---------------- |
| 🏪 **Estabelecimento (empresa)** | Configurar o negócio, gerenciar o cardápio (CRUD), ver pedidos, avançar o status até "Pronto", consultar faturamento e histórico. |
| 🛒 **Cliente** | Ver o cardápio, filtrar por categoria, montar o carrinho, finalizar o pedido, acompanhar o status e consultar o código de entrega. |
| 🛵 **Entregador** | Ver apenas pedidos "Prontos", selecionar até 3 por viagem, iniciar a viagem, ver os endereços e confirmar a entrega com o código. |

### Ciclo de vida do pedido

```mermaid
flowchart LR
    A([Recebido]) --> B([Em preparo]) --> C([Pronto]) --> D([Saiu para entrega]) --> E([Entregue])
    A -.-> X([Cancelado])
    B -.-> X
    C -.-> X
```

> O cancelamento é possível **antes** de "Saiu para entrega".

### Regras do fluxo de entrega

1. Quando o estabelecimento marca o pedido como **Pronto**, ele aparece na lista do entregador
   mostrando apenas **bairro, itens e valor**. O endereço completo fica oculto.
2. O entregador **seleciona até 3 pedidos** para formar uma viagem. Um pedido só pode ser
   reservado por um entregador (reserva atômica, para que dois entregadores não peguem o mesmo).
3. Ao **iniciar a viagem**, os pedidos mudam para **Saiu para entrega**, o entregador passa a
   ver os **endereços completos** e o sistema **gera um código de 4 dígitos** por pedido.
4. O código aparece **somente na tela do cliente**.
5. No local, o cliente informa o código e o entregador o digita no sistema.
6. Código correto: o pedido muda para **Entregue**. Código incorreto: erro e **limite de tentativas**.
7. Uma nova viagem só começa quando todos os pedidos da atual estiverem **entregues ou cancelados**.

<details>
<summary>📈 Ver o diagrama da confirmação por código</summary>

```mermaid
sequenceDiagram
    actor E as Estabelecimento
    actor C as Cliente
    actor D as Entregador
    participant S as Sistema

    E->>S: Marca o pedido como Pronto
    S-->>D: Mostra bairro, itens e valor (sem endereço)
    D->>S: Seleciona até 3 pedidos e inicia a viagem
    S-->>D: Libera os endereços completos
    S-->>C: Exibe o código de 4 dígitos
    C->>D: Informa o código pessoalmente
    D->>S: Digita o código
    alt Código correto
        S-->>C: Pedido Entregue
    else Código incorreto
        S-->>D: Erro e contagem de tentativas
    end
```

</details>

---

## Benchmarking (Análise Comparativa)

| Ferramenta | Pontos Fortes | Limitações | Diferencial da Solução |
| ---------- | ------------- | ---------- | ---------------------- |
| iFood | Grande base de clientes e entrega integrada | Comissões altas para o estabelecimento | Sem comissão e com controle próprio dos clientes |
| Anota AI | Cardápio digital e pedidos via WhatsApp | Foco em atendimento, pouca gestão de entregas | Controle da viagem do entregador e confirmação por código |
| Goomer | Cardápio digital e gestão de pedidos | Planos pagos e funcionalidades amplas demais | Interface enxuta, adaptável a vários tipos de negócio |
| Cardápio Web | Painel completo para o lojista | Curva de aprendizado e custo mensal | Fluxo simples com três perfis bem definidos |

---

## Equipe

- **Eric Fabrício Dantas Linhares** - 202614320012 | [GitHub](https://github.com/ericfabricio7) | [LinkedIn](https://www.linkedin.com/in/eric-fabricio/)
- **Gabriel Leite Cavalcanti de Albuquerque** - 202614320027 | [GitHub](https://github.com/leitecavalcanti-lab) | [LinkedIn](https://www.linkedin.com/in/gabriel-cavalcanti-241a44432/)
- **José Henrique de Sousa Leite** - 202614320021 | [GitHub](https://github.com/josehenrique26) | [LinkedIn](https://www.linkedin.com/in/jos%C3%A9-henrique-de-sousa-leite-b861463b4)
- **Mateus Menezes de Souza** - 202614320031 | [GitHub](https://github.com/mateussmenezes) | [LinkedIn](https://www.linkedin.com/in/mateus-menezes-705782406/)

---

## Documentação & Recursos

- **Pitch / Apresentação:** [PREENCHER: link dos slides da proposta]
- **Protótipos / Design:** [Ver protótipos](docs/prototypes/) | [Figma](https://www.figma.com/make/O4jmNIXp7j0otHUTHx6u82/PizzaFlow-Web-App-Design)
- **Workflow / Kanban:** [GitHub Projects](https://github.com/users/josehenrique26/projects/2)
- **Documentação do Projeto:** [Ver pasta de documentação](docs/)
  - [Modelo de dados](docs/data-model.md)
  - [Regras da viagem e do código de entrega](docs/delivery-flow.md)
  - [Backlog planejado da Entrega 1.2](docs/issues-entrega-1.2.md)
  - [Implementação e testes dos RF-EMP-12, 13 e 15](docs/rf-emp-12-13-15.md)

---

## Páginas / Telas da Aplicação

### Aplicação Completa em Produção — Projeto 1.2 (Vercel + Supabase)

- 🚀 **Home / Vitrine de Estabelecimentos:** [https://peddi-ten.vercel.app](https://peddi-ten.vercel.app)
- 🔑 **Login e Cadastro:** [Entrar (`/login`)](https://peddi-ten.vercel.app/login) · [Criar conta (`/cadastro`)](https://peddi-ten.vercel.app/cadastro)
- 🛒 **Cliente:** [Cardápio (`/cardapio`)](https://peddi-ten.vercel.app/cardapio) · [Carrinho (`/carrinho`)](https://peddi-ten.vercel.app/carrinho) · [Checkout (`/checkout`)](https://peddi-ten.vercel.app/checkout) · [Meus Pedidos (`/pedidos`)](https://peddi-ten.vercel.app/pedidos)
- 🏪 **Estabelecimento:** [Dashboard (`/admin/dashboard`)](https://peddi-ten.vercel.app/admin/dashboard) · [Produtos (`/admin/products`)](https://peddi-ten.vercel.app/admin/products) · [Pedidos (`/admin/pedidos`)](https://peddi-ten.vercel.app/admin/pedidos) · [Entregadores (`/admin/entregadores`)](https://peddi-ten.vercel.app/admin/entregadores) · [Configurações (`/admin/config`)](https://peddi-ten.vercel.app/admin/config)
- 🛵 **Entregador:** [Pedidos Disponíveis (`/entregador/disponiveis`)](https://peddi-ten.vercel.app/entregador/disponiveis) · [Viagem Atual (`/entregador/viagem`)](https://peddi-ten.vercel.app/entregador/viagem)

### Protótipo Estático da Etapa Inicial (GitHub Pages)

**Índice**

- 🏠 **Índice / Home:** [https://josehenrique26.github.io/peddi/](https://josehenrique26.github.io/peddi/)

**Acesso**

- 🔑 **Login:** [login.html](https://josehenrique26.github.io/peddi/screens/auth/login.html)
- 📝 **Cadastro:** [register.html](https://josehenrique26.github.io/peddi/screens/auth/register.html)

**Cliente**

- 🍽️ **Cardápio:** [menu.html](https://josehenrique26.github.io/peddi/screens/client/menu.html)
- 🛒 **Carrinho e Checkout:** [cart.html](https://josehenrique26.github.io/peddi/screens/client/cart.html)
- 📦 **Meus Pedidos:** [orders.html](https://josehenrique26.github.io/peddi/screens/client/orders.html)
- 🔢 **Acompanhamento (com código de entrega):** [order-tracking.html](https://josehenrique26.github.io/peddi/screens/client/order-tracking.html)

**Estabelecimento**

- 📊 **Dashboard:** [dashboard.html](https://josehenrique26.github.io/peddi/screens/company/dashboard.html)
- 📋 **Gestão de Cardápio:** [admin-menu.html](https://josehenrique26.github.io/peddi/screens/company/admin-menu.html)
- 🧾 **Gestão de Pedidos:** [admin-orders.html](https://josehenrique26.github.io/peddi/screens/company/admin-orders.html)

**Entregador**

- 🛵 **Pedidos Disponíveis:** [available.html](https://josehenrique26.github.io/peddi/screens/courier/available.html)
- 🗺️ **Viagem Atual e Confirmação por Código:** [trip.html](https://josehenrique26.github.io/peddi/screens/courier/trip.html)

> Nesta etapa as telas são **estáticas, com dados fictícios** (HTML + CSS). Nada é gravado e não há login real.

---

## Funcionalidades Planejadas (Features)

O backlog completo (requisitos funcionais e não funcionais, com critérios de aceitação) está no [GitHub Projects](https://github.com/users/josehenrique26/projects/2).

### Etapa inicial (interface estática com dados fictícios)

- [x] Telas estáticas dos três perfis (HTML + CSS)
- [x] Página `index.html` com links para todas as telas
- [x] Telas responsivas (celular e computador)
- [x] Badges de status padronizados em todas as telas
- [x] Identidade visual do Peddi (nome, logo e paleta) aplicada a todas as telas
- [x] Vocabulário neutro nas telas (produto, categoria e estabelecimento)

### Projeto 1.1 (Front-end Vanilla)

- [x] Perfil simulado por seletor (sem login real)
- [x] Configuração do estabelecimento: nome, tipo de negócio, logo, horário e taxa de entrega
- [x] Listagem do cardápio com filtro por categoria e busca (`filter`)
- [x] Carrinho com observação por item e total calculado (`map` e `reduce`)
- [x] Checkout com endereço (CEP via ViaCEP) e forma de pagamento
- [x] CRUD de produtos e categorias pelo estabelecimento (LocalStorage)
- [x] Criação de pedidos, acompanhamento e alteração de status ao longo do fluxo
- [x] Seleção de até 3 pedidos por viagem, com reserva sem duplicidade
- [x] Código de entrega de 4 dígitos, confirmação, limite de tentativas e registro de falha na entrega
- [x] Painel do estabelecimento com faturamento, ticket médio e série histórica (`reduce`)
- [x] Organização modular com ESM e uso do Vite (template vanilla)

### Projeto 1.2 (Next.js, React e Supabase)

- [x] Autenticação (cadastro, login e logout) com Supabase Auth e sincronização em `profiles`
- [x] Proteção de rotas e redirecionamento por perfil (`middleware.ts` + `AuthGate`)
- [x] Persistência no PostgreSQL (Supabase), com isolamento multi-estabelecimento (`establishments`)
- [x] Políticas de Row Level Security (RLS) por perfil e por loja
- [x] Funções SQL (RPC) no banco: vínculo de entregador, reserva de pedidos, início de viagem e confirmação de entrega
- [x] Formulários validados com React Hook Form, Zod e RegExp (cadastro, login, endereço/CEP via ViaCEP, telefone, produto, entregador e configurações)
- [x] Gerência de estado com Zustand (`persist` no carrinho), Context API (`ToastProvider`) e TanStack Query (cache e mutações)
- [x] Atualização automática de status dos pedidos (polling com TanStack Query e Supabase Realtime)
- [x] Upload de imagens dos produtos e da logomarca no Supabase Storage (`products` e `logos`)

### Fora do escopo inicial (possíveis evoluções)

- Vitrine com vários estabelecimentos para o cliente escolher
- Pagamento online real (será simulado: dinheiro, pix fictício e cartão na entrega)
- Rastreamento do entregador em mapa
- Adicionais e combos personalizados
- Notificações push ou por WhatsApp

---

## Estratégia para Obtenção de Dados Reais (Hipóteses Técnicas)

- **Fontes de Dados & Coleta:**
  - Cardápio e categorias cadastrados pelo próprio estabelecimento, com opção futura de
    importação em lote via arquivo CSV;
  - Preenchimento automático de rua, bairro e cidade pelo CEP com a API [ViaCEP](https://viacep.com.br/);
  - Imagens dos produtos e logo enviadas pelo estabelecimento e armazenadas no **Supabase Storage**.
- **Armazenamento & API:**
  - Tabelas modeladas no **Supabase PostgreSQL** (modelo abaixo);
  - Autenticação com **Supabase Auth**, com o papel do usuário guardado em `profiles`;
  - **Row Level Security (RLS)**: o cliente vê apenas seus pedidos, o entregador vê apenas
    pedidos "Prontos" (sem endereço completo) e os da própria viagem, e o estabelecimento vê todos os seus;
  - Reserva dos pedidos e validação do código por **funções SQL (RPC)** do Supabase, garantindo
    atomicidade, limite de 3 pedidos por viagem e limite de tentativas;
  - Atualização de status por polling com TanStack Query, com **Supabase Realtime** como evolução.

### Do dado fictício ao dado real

| O que a tela mostra hoje (fictício) | De onde virá o dado real | Quando |
| ----------------------------------- | ------------------------ | ------ |
| Nome, tipo e taxa do estabelecimento | Configuração feita pelo estabelecimento | 1.1: LocalStorage; 1.2: tabela `establishments` |
| Produtos, categorias e preços | Cadastro feito pelo estabelecimento (CRUD) | 1.1: LocalStorage ou `json-server`; 1.2: `products` e `categories` |
| Fotos e logo | Upload feito pelo estabelecimento | 1.2: Supabase Storage |
| Endereço do cliente | Digitação + consulta de CEP no ViaCEP | 1.1 e 1.2 |
| Pedidos e status | Criação pelo cliente e avanço pelo estabelecimento | 1.1: LocalStorage; 1.2: `orders` e `order_items` |
| Viagem e código de entrega | Geração ao iniciar a viagem | 1.1: função em `utils/`; 1.2: função RPC no banco |
| Faturamento do dashboard | Soma dos pedidos não cancelados (`reduce`) | 1.1 e 1.2 |
| Login e perfil | Cadastro real de usuários | 1.2: Supabase Auth + `profiles` |

### Modelo de dados inicial

| Tabela | Principais campos |
| ------ | ----------------- |
| `establishments` | id, owner_id, nome, tipo_negocio, slug, logo_url, cor_marca, icone_marca, taxa_entrega, ativo, codigo_conexao |
| `profiles` | id, nome, telefone, role (`cliente`, `empresa`, `entregador`), establishment_id, ativo |
| `categories` | id, establishment_id, nome |
| `products` | id, establishment_id, category_id, nome, descricao, preco (centavos), imagem_url, icone_emoji, disponivel |
| `couriers` | id, establishment_id, profile_id, nome, telefone, ativo |
| `orders` | id, codigo_curto, establishment_id, client_id, delivery_id, status, subtotal, taxa_entrega, total, endereco, bairro, cidade, complemento, forma_pagamento, codigo_entrega, tentativas, motivo_falha, created_at |
| `order_items` | id, order_id, product_id, nome_produto, quantidade, preco_unitario, observacao |
| `order_history` | id, order_id, de_status, para_status, autor_rotulo, nota, alterado_por, alterado_em |
| `deliveries` | id, entregador_id, status (`em_andamento`, `finalizada`), iniciada_em, finalizada_em |

<details>
<summary>🗺️ Ver o diagrama de relacionamento das tabelas</summary>

```mermaid
erDiagram
    ESTABLISHMENTS ||--o{ CATEGORIES : possui
    ESTABLISHMENTS ||--o{ PRODUCTS : oferece
    ESTABLISHMENTS ||--o{ ORDERS : recebe
    PROFILES ||--o{ ORDERS : "faz (cliente)"
    PROFILES ||--o{ DELIVERIES : "realiza (entregador)"
    CATEGORIES ||--o{ PRODUCTS : agrupa
    PRODUCTS ||--o{ ORDER_ITEMS : "aparece em"
    ORDERS ||--|{ ORDER_ITEMS : contem
    DELIVERIES ||--o{ ORDERS : "reune ate 3"
```

</details>

---

## Tecnologias

- **Etapa inicial:** HTML5, CSS3 e Tailwind CSS
- **Projeto 1.1:** JavaScript (ESM), Vite (template vanilla), LocalStorage ou `json-server`
- **Projeto 1.2:** Next.js (App Router), TypeScript, React, Tailwind CSS, shadcn/ui, Supabase, React Hook Form, Zod, Zustand, TanStack Query
- **Qualidade (diferenciais):** Vitest, Testing Library, Playwright, Biome, Husky e lint-staged

### Como cada critério da disciplina será atendido

<details>
<summary>📌 Projeto 1.1 (Vanilla)</summary>

| Critério | Onde aparece no Peddi |
| -------- | --------------------- |
| Programação funcional | `filter` no cardápio por categoria e busca; `map` para montar as listas; `reduce` no total do carrinho, no faturamento e no ranking |
| ESM | Todo o `src/` com `import` e `export`, separado em `pages/`, `components/`, `services/` e `utils/` |
| Estruturação de dados | Produtos, categorias, pedidos e viagens em arrays, persistidos no LocalStorage ou `json-server` |
| DOM e componentes dinâmicos | Cards, badges e modais criados com `createElement` e `appendChild`, mais o CRUD do cardápio |
| Eventos | Cliques (adicionar ao carrinho, mudar status), formulários e campos de busca e filtro |
| Vite | Projeto criado a partir do template vanilla, em `vanilla/` |

</details>

<details>
<summary>📌 Projeto 1.2 (React + Supabase)</summary>

| Critério | Onde aparece no Peddi |
| -------- | --------------------- |
| Arquitetura | Next.js 14 (App Router) e TypeScript em `web/src/`, separado em `app/`, `components/`, `hooks/`, `services/`, `schemas/`, `stores/`, `lib/` e `middleware.ts` |
| Supabase | Auth (`login`, `cadastro`, `logout`), proteção por perfil (`middleware.ts` + RLS), CRUD em PostgreSQL, Storage (`products` e `logos`) e funções RPC transacionais |
| Componentes e UI | Componentes reutilizáveis (`CardProduto`, `ProductImage`, `QtyStepper`, `TotalsBox`, `OrderTracker`, `StatusEntregaBanner`, `BadgeStatus`, `ConfirmDialog`, `ImageUpload`) com Tailwind CSS e Design System responsivo |
| Formulários | React Hook Form + Zod + RegExp (CEP, telefone, slug e código de conexão), consulta automática ViaCEP e mensagens de erro acessíveis por campo |
| Estado | `useState`, Context API (`ToastProvider` e `AdminShellContext`), Zustand com `persist` (`cart-store.ts`) e TanStack Query + Supabase Realtime |

</details>

---

## Estrutura do Repositório

Um único repositório com uma pasta por etapa. Cada pasta é independente.

<details>
<summary>📁 Ver a estrutura de pastas</summary>

```text
peddi/
├── index.html          índice de links das telas estáticas
├── README.md
├── preview.png         print 16:9, até 500 KB
├── .github/            modelos de issue e de pull request
├── docs/
│   ├── prototypes/     prints do Figma e logo
│   ├── data-model.md   tabelas do Supabase
│   └── delivery-flow.md regras da viagem e do código
├── screens/            ETAPA INICIAL (HTML + CSS)
│   ├── assets/         css e imagens
│   ├── auth/           login, register
│   ├── client/         menu, cart, orders, order-tracking
│   ├── company/        dashboard, admin-menu, admin-orders
│   └── courier/        available, trip
├── vanilla/            PROJETO 1.1 (Vite + JavaScript puro)
└── web/                PROJETO 1.2 (Next.js + TypeScript + Supabase)
    ├── .env.example    modelo de variáveis de ambiente do Supabase
    ├── supabase/       migrations PostgreSQL/RLS/RPC/Storage (0001..0010) e seed.sql
    └── src/
        ├── app/        rotas App Router (/cardapio, /carrinho, /checkout, /pedidos, /admin, /entregador, /login, /cadastro)
        ├── components/ componentes visuais reutilizáveis e provedores
        ├── hooks/      hooks customizados com TanStack Query e Realtime
        ├── lib/        cliente Supabase SSR, formatação e regras puras
        ├── schemas/    schemas de validação com Zod e RegExp
        ├── services/   camada de integração com Supabase, Storage e ViaCEP
        ├── stores/     estado global do carrinho com Zustand (persist)
        └── middleware.ts proteção de rotas e redirecionamento por perfil
```

</details>

---

## Como executar

### 1. Clonar o repositório

```bash
git clone https://github.com/josehenrique26/peddi.git
cd peddi
```

### 2. Etapa Inicial — Telas estáticas (`screens/`)

Abra o arquivo `index.html` da raiz no navegador ou acesse a versão publicada no [GitHub Pages](https://josehenrique26.github.io/peddi/).

### 3. Projeto 1.1 — Front-end Vanilla (`vanilla/`)

```bash
cd vanilla
npm install
npm run dev
```

Acesse o endereço exibido pelo Vite no terminal (por padrão `http://localhost:5173`). Para rodar os testes unitários: `npm test`.

### 4. Projeto 1.2 — Next.js + Supabase (`web/`)

1. **Banco de dados no Supabase:** crie um projeto no [Supabase](https://supabase.com/) e, no **SQL Editor**, execute em ordem os arquivos de `web/supabase/migrations/` (`0001_schema.sql` até `0010_courier_history_rls.sql`) e, opcionalmente, `web/supabase/seed.sql` para dados iniciais de demonstração.
2. **Variáveis de ambiente:** dentro de `web/`, copie o arquivo `.env.example` para `.env.local` e preencha com a URL e a chave pública (`anon` / *publishable*) do seu projeto Supabase:
   ```bash
   cd web
   cp .env.example .env.local
   ```
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
   ```
3. **Instalação e execução:**
   ```bash
   npm install
   npm run dev
   ```
   Abra `http://localhost:3000` no navegador. Para gerar e validar o build de produção: `npm run build`.

---

## Fluxo de Trabalho

- Uma **issue por requisito**, com objetivo e critérios de aceitação em checklist (RF-GEN, RF-CLI, RF-EMP, RF-ENT e RNF).
- Labels por **perfil** (`cliente`, `empresa`, `entregador`, `geral`), por **tipo** (`rnf`) e por **etapa** (`inicial`, `1.1`, `1.2`).
- Quadro Kanban no GitHub Projects: Backlog, Em andamento, Em revisão e Concluído.
- Todo commit ou pull request cita a issue (`closes #N`), registrando a participação de cada integrante.

---

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).
