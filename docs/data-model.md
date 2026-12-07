# Modelo de Dados Relacional (PostgreSQL / Supabase — Projeto 1.2)

O banco de dados do **Peddi** no Supabase PostgreSQL é definido pelas migrations em [`web/supabase/migrations/`](../web/supabase/migrations/):

1. [`0001_schema.sql`](../web/supabase/migrations/0001_schema.sql), [`0002_rls.sql`](../web/supabase/migrations/0002_rls.sql) e [`0003_functions.sql`](../web/supabase/migrations/0003_functions.sql) — schema inicial, políticas RLS e funções transacionais de pedidos/entregas.
2. [`0004_couriers.sql`](../web/supabase/migrations/0004_couriers.sql), [`0005_connection_codes.sql`](../web/supabase/migrations/0005_connection_codes.sql), [`0006_courier_select_policy.sql`](../web/supabase/migrations/0006_courier_select_policy.sql) e [`0007_courier_account_link.sql`](../web/supabase/migrations/0007_courier_account_link.sql) — gestão, segurança e vínculo de entregadores.
3. [`0008_catalog_tenant_rls.sql`](../web/supabase/migrations/0008_catalog_tenant_rls.sql) — isolamento do catálogo por estabelecimento, validação de categorias/produtos e proteção das relações entre eles.
4. [`0009_storage_buckets.sql`](../web/supabase/migrations/0009_storage_buckets.sql) — buckets públicos para fotos e logos, com escrita isolada pelo estabelecimento.
5. [`0010_courier_history_rls.sql`](../web/supabase/migrations/0010_courier_history_rls.sql) — restringe a leitura de viagens às empresas dos entregadores vinculados.
6. [`0011_public_store_code_lookup.sql`](../web/supabase/migrations/0011_public_store_code_lookup.sql) — resolve código de conexão para nome, slug e status públicos, sem expor o código em consultas diretas.
7. [`0012_company_self_order.sql`](../web/supabase/migrations/0012_company_self_order.sql) — permite que empresa insira pedidos somente no próprio estabelecimento; clientes mantêm o fluxo normal e entregadores não podem comprar.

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

O preço de `products.preco` e os valores dos pedidos são inteiros em centavos. A categoria de um produto deve pertencer ao mesmo estabelecimento. A migration `0008` mantém dados legados para revisão, mas impede novas escritas sem estabelecimento/categoria e aplica as policies de escrita por dono.

As imagens ficam nos buckets públicos `products` e `logos`, em caminhos iniciados pelo UUID do estabelecimento. A migration `0009` cria os buckets e limita leitura pública e escrita/exclusão a usuários `empresa` do estabelecimento correspondente.
