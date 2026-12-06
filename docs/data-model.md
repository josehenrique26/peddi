# Modelo de Dados Relacional (PostgreSQL / Supabase — Projeto 1.2)

O banco de dados do **Peddi** no Supabase PostgreSQL é estruturado em três arquivos de migração na pasta [`web/supabase/migrations/`](file:///home/mateus/Documentos/github/peddi/web/supabase/migrations):

1. [`0001_schema.sql`](file:///home/mateus/Documentos/github/peddi/web/supabase/migrations/0001_schema.sql) — Tipos enumerados, tabelas relacionais, índices e triggers automáticas de perfil e histórico.
2. [`0002_rls.sql`](file:///home/mateus/Documentos/github/peddi/web/supabase/migrations/0002_rls.sql) — Políticas de Row Level Security (RLS) isolando os acessos de `cliente`, `empresa` e `entregador`.
3. [`0003_functions.sql`](file:///home/mateus/Documentos/github/peddi/web/supabase/migrations/0003_functions.sql) — Stored Procedures (RPC) transacionais para reserva atômica de viagem (`iniciar_viagem`), validação de código com limite de tentativas (`confirmar_entrega`) e registro de falha (`registrar_falha_entrega`).
4. `0004_couriers.sql` e `0005_connection_codes.sql` — Pré-cadastro de entregadores e código seguro de conexão da empresa.
5. `0006_courier_select_policy.sql` e `0007_courier_account_link.sql` — Corrigem a leitura RLS dos entregadores e vinculam a conta autenticada ao pré-cadastro por telefone e código, além de limitar os pedidos à empresa vinculada.

---

## Tabelas e Relacionamentos

| Tabela | Chave Primária | Principais Colunas | Papel no Sistema |
| :--- | :--- | :--- | :--- |
| `establishments` | `id (uuid)` | `owner_id`, `nome`, `tipo_negocio`, `endereco`, `descricao`, `slug`, `codigo_conexao`, `taxa_entrega`, `ativo`, `cor_marca`, `icone_marca`, `logo_url` | Armazena os dados configuráveis do estabelecimento e sua identidade visual. |
| `profiles` | `id (uuid)` | `nome`, `telefone`, `role` (`cliente`, `empresa`, `entregador`), `establishment_id`, `ativo` | Estende `auth.users` via trigger `on_auth_user_created`. |
| `couriers` | `id (uuid)` | `establishment_id`, `nome`, `telefone`, `ativo`, `profile_id` | Pré-cadastro da empresa; `profile_id` liga o registro à conta autenticada do entregador, confirmado com telefone e código de conexão. |
| `categories` | `id (uuid)` | `establishment_id`, `nome` | Categorias do cardápio de cada estabelecimento. |
| `products` | `id (uuid)` | `establishment_id`, `category_id`, `nome`, `descricao`, `preco` (centavos), `imagem_url`, `icone_emoji`, `disponivel` | Catálogo de produtos com preço em centavos. |
| `deliveries` | `id (uuid)` | `entregador_id`, `status` (`em_andamento`, `finalizada`), `iniciada_em`, `finalizada_em` | Agrupa até 3 pedidos em uma única viagem do entregador. |
| `orders` | `id (uuid)` | `codigo_curto`, `establishment_id`, `client_id`, `delivery_id`, `status`, `nome_cliente`, `telefone`, `endereco`, `bairro`, `complemento`, `forma_pagamento`, `subtotal`, `taxa_entrega`, `total`, `codigo_entrega`, `tentativas`, `motivo_falha`, `created_at` | Pedido com valores congelados no momento da compra e controle de código de 4 dígitos. |
| `order_items` | `id (uuid)` | `order_id`, `product_id`, `nome_produto`, `quantidade`, `preco_unitario`, `observacao` | Itens do pedido preservando o preço unitário histórico. |
| `order_history` | `id (uuid)` | `order_id`, `de_status`, `para_status`, `autor_rotulo`, `nota`, `alterado_por`, `alterado_em` | Auditoria alimentada automaticamente pela trigger `trg_historico_pedido`. |
