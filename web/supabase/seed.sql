-- Seed oficial do Peddi (Projeto 1.2) — Espelha os dados ricos do Vanilla (Forno da Vila)
-- Popula estabelecimentos, categorias, produtos, pedidos em cada coluna do Kanban e histórico para o Dashboard.

do $$
declare
  v_forno_id uuid := '11111111-1111-4111-8111-111111111101';
  v_burger_id uuid := '11111111-1111-4111-8111-111111111102';

  v_cat_pizzas uuid := '22222222-2222-4222-8222-222222222201';
  v_cat_sobremesas uuid := '22222222-2222-4222-8222-222222222202';
  v_cat_bebidas uuid := '22222222-2222-4222-8222-222222222203';

  v_p1 uuid := '33333333-3333-4333-8333-333333333301';
  v_p2 uuid := '33333333-3333-4333-8333-333333333302';
  v_p3 uuid := '33333333-3333-4333-8333-333333333303';
  v_p4 uuid := '33333333-3333-4333-8333-333333333304';
  v_p5 uuid := '33333333-3333-4333-8333-333333333305';
  v_p6 uuid := '33333333-3333-4333-8333-333333333306';
  v_p7 uuid := '33333333-3333-4333-8333-333333333307';
  v_p8 uuid := '33333333-3333-4333-8333-333333333308';
  v_p9 uuid := '33333333-3333-4333-8333-333333333309';

  v_ord_1005 uuid := '44444444-4444-4444-8444-444444441005';
  v_ord_1003 uuid := '44444444-4444-4444-8444-444444441003';
  v_ord_1004 uuid := '44444444-4444-4444-8444-444444441004';
  v_ord_1006 uuid := '44444444-4444-4444-8444-444444441006';
  v_ord_1007 uuid := '44444444-4444-4444-8444-444444441007';
  v_ord_1008 uuid := '44444444-4444-4444-8444-444444441008';
  v_ord_1010 uuid := '44444444-4444-4444-8444-444444441010';
  v_ord_1011 uuid := '44444444-4444-4444-8444-444444441011';
  v_ord_1012 uuid := '44444444-4444-4444-8444-444444441012';
  v_ord_1013 uuid := '44444444-4444-4444-8444-444444441013';

  v_dia integer;
  v_hist_order_id uuid;
begin
  -- 1. Estabelecimentos
  insert into public.establishments (
    id, nome, tipo_negocio, endereco, descricao, slug, codigo_conexao, taxa_entrega, ativo, cor_marca, icone_marca
  ) values
  (
    v_forno_id,
    'Forno da Vila',
    'Pizzaria',
    'Rua das Oliveiras, 214 — Centro',
    'Pizzas de massa fermentada por 48 horas, assadas em forno a lenha.',
    'forno-da-vila',
    'VILA482',
    600,
    true,
    '#FF6A1A',
    '🍕'
  ),
  (
    v_burger_id,
    'Burger Quintal',
    'Hamburgueria',
    'Av. Beira Rio, 880 — Jardim Camélia',
    'Hambúrgueres artesanais, batata rústica e milkshakes.',
    'burger-quintal',
    'BURG731',
    500,
    true,
    '#2E9E5B',
    '🍔'
  )
  on conflict (id) do nothing;

  -- 2. Categorias (Forno da Vila)
  insert into public.categories (id, establishment_id, nome) values
    (v_cat_pizzas, v_forno_id, 'Pizzas'),
    (v_cat_sobremesas, v_forno_id, 'Sobremesas'),
    (v_cat_bebidas, v_forno_id, 'Bebidas')
  on conflict (id) do nothing;

  -- 3. Produtos (Forno da Vila)
  insert into public.products (id, establishment_id, category_id, nome, descricao, preco, icone_emoji, disponivel) values
    (v_p1, v_forno_id, v_cat_pizzas, 'Pizza Margherita', 'Molho de tomate artesanal, muçarela de búfala, manjericão fresco e azeite.', 4200, '🍕', true),
    (v_p2, v_forno_id, v_cat_pizzas, 'Pizza Calabresa', 'Calabresa artesanal fatiada, cebola roxa, azeitonas e orégano.', 4600, '🍕', true),
    (v_p3, v_forno_id, v_cat_pizzas, 'Pizza Quatro Queijos', 'Muçarela, provolone, gorgonzola e parmesão sobre molho branco.', 5200, '🧀', true),
    (v_p4, v_forno_id, v_cat_pizzas, 'Pizza Portuguesa', 'Presunto, ovo, cebola, pimentão, ervilha e azeitonas.', 4900, '🍕', true),
    (v_p5, v_forno_id, v_cat_pizzas, 'Pizza de Camarão', 'Camarão salteado no alho, catupiry e cebolinha.', 6800, '🍤', false),
    (v_p6, v_forno_id, v_cat_sobremesas, 'Pizza Doce de Chocolate', 'Chocolate ao leite derretido com morangos frescos.', 3800, '🍫', true),
    (v_p9, v_forno_id, v_cat_sobremesas, 'Brownie com sorvete', 'Brownie quente de chocolate meio amargo com bola de creme.', 1500, '🍰', true),
    (v_p7, v_forno_id, v_cat_bebidas, 'Guaraná 2 L', 'Refrigerante gelado, garrafa de 2 litros.', 1200, '🥤', true),
    (v_p8, v_forno_id, v_cat_bebidas, 'Suco de laranja 400 ml', 'Laranja espremida na hora, sem açúcar.', 900, '🧃', true)
  on conflict (id) do nothing;

  -- 4. Pedidos ativos e recentes (Kanban e Dashboard)
  insert into public.orders (
    id, codigo_curto, establishment_id, status, nome_cliente, telefone, endereco, bairro, complemento,
    forma_pagamento, subtotal, taxa_entrega, total, codigo_entrega, motivo_falha, created_at
  ) values
    (v_ord_1011, 'PED-1011', v_forno_id, 'recebido', 'Ana Beatriz Lima', '(83) 90000-0101', 'Rua das Acácias, 120', 'Jardim Camélia', 'Apto 302', 'pix', 7600, 600, 8200, '4819', null, now() - interval '6 minutes'),
    (v_ord_1010, 'PED-1010', v_forno_id, 'em_preparo', 'Larissa Gomes', '(83) 90000-0105', 'Travessa do Porto, 9', 'Centro', 'Fundos', 'pix', 10600, 600, 11200, '7231', null, now() - interval '18 minutes'),
    (v_ord_1006, 'PED-1006', v_forno_id, 'pronto', 'Ana Beatriz Lima', '(83) 90000-0101', 'Rua das Acácias, 120', 'Jardim Camélia', 'Apto 302', 'pix', 6100, 600, 6700, '3190', null, now() - interval '35 minutes'),
    (v_ord_1007, 'PED-1007', v_forno_id, 'pronto', 'Marcos Vinícius Rocha', '(83) 90000-0102', 'Av. Central, 455', 'Centro', '', 'cartao', 8400, 600, 9000, '5582', null, now() - interval '42 minutes'),
    (v_ord_1008, 'PED-1008', v_forno_id, 'pronto', 'Juliana Teixeira', '(83) 90000-0103', 'Rua do Sol, 78', 'Bairro Novo', 'Casa 2', 'pix', 6100, 600, 6700, '9044', null, now() - interval '38 minutes'),
    (v_ord_1003, 'PED-1003', v_forno_id, 'saiu_para_entrega', 'Juliana Teixeira', '(83) 90000-0103', 'Rua do Sol, 78', 'Bairro Novo', 'Casa 2', 'pix', 11000, 600, 11600, '6412', null, now() - interval '75 minutes'),
    (v_ord_1004, 'PED-1004', v_forno_id, 'saiu_para_entrega', 'Paulo Henrique Alves', '(83) 90000-0104', 'Rua das Palmeiras, 33', 'Jardim Camélia', '', 'dinheiro', 5700, 600, 6300, '2918', null, now() - interval '70 minutes'),
    (v_ord_1005, 'PED-1005', v_forno_id, 'entregue', 'Larissa Gomes', '(83) 90000-0105', 'Travessa do Porto, 9', 'Centro', 'Fundos', 'pix', 6400, 600, 7000, '1184', null, now() - interval '95 minutes'),
    (v_ord_1012, 'PED-1012', v_forno_id, 'rejeitado', 'Marcos Vinícius Rocha', '(83) 90000-0102', 'Av. Central, 455', 'Centro', '', 'pix', 6800, 600, 7400, null, 'Camarão em falta hoje. Pedimos desculpas, o item volta ao cardápio assim que chegar.', now() - interval '3 hours'),
    (v_ord_1013, 'PED-1013', v_forno_id, 'cancelado', 'Juliana Teixeira', '(83) 90000-0103', 'Rua do Sol, 78', 'Bairro Novo', 'Casa 2', 'pix', 4200, 600, 4800, null, 'Mudança de planos, não vou mais precisar.', now() - interval '4 hours')
  on conflict (id) do nothing;

  -- 5. Itens dos pedidos principais
  insert into public.order_items (order_id, product_id, nome_produto, quantidade, preco_unitario, observacao) values
    (v_ord_1011, v_p2, 'Pizza Calabresa', 1, 4600, 'Sem cebola, por favor'),
    (v_ord_1011, v_p9, 'Brownie com sorvete', 2, 1500, null),
    (v_ord_1010, v_p1, 'Pizza Margherita', 1, 4200, null),
    (v_ord_1010, v_p3, 'Pizza Quatro Queijos', 1, 5200, 'Borda bem assada'),
    (v_ord_1010, v_p7, 'Guaraná 2 L', 1, 1200, null),
    (v_ord_1006, v_p3, 'Pizza Quatro Queijos', 1, 5200, null),
    (v_ord_1006, v_p8, 'Suco de laranja 400 ml', 1, 900, null),
    (v_ord_1007, v_p1, 'Pizza Margherita', 2, 4200, null),
    (v_ord_1008, v_p4, 'Pizza Portuguesa', 1, 4900, null),
    (v_ord_1008, v_p7, 'Guaraná 2 L', 1, 1200, null),
    (v_ord_1003, v_p4, 'Pizza Portuguesa', 2, 4900, null),
    (v_ord_1003, v_p7, 'Guaraná 2 L', 1, 1200, null),
    (v_ord_1004, v_p1, 'Pizza Margherita', 1, 4200, null),
    (v_ord_1004, v_p9, 'Brownie com sorvete', 1, 1500, null),
    (v_ord_1005, v_p2, 'Pizza Calabresa', 1, 4600, null),
    (v_ord_1005, v_p8, 'Suco de laranja 400 ml', 2, 900, null),
    (v_ord_1012, v_p5, 'Pizza de Camarão', 1, 6800, null),
    (v_ord_1013, v_p1, 'Pizza Margherita', 1, 4200, null);

  -- 6. Série histórica dos últimos 14 dias para alimentar o gráfico do Dashboard (7 dias e 30 dias)
  for v_dia in 1..14 loop
    insert into public.orders (
      codigo_curto, establishment_id, status, nome_cliente, telefone, endereco, bairro,
      forma_pagamento, subtotal, taxa_entrega, total, created_at
    ) values (
      'PED-' || (1200 + v_dia),
      v_forno_id,
      'entregue',
      'Cliente Histórico #' || v_dia,
      '(83) 98888-0000',
      'Rua das Oliveiras, ' || (100 + v_dia),
      'Centro',
      'pix',
      5400,
      600,
      6000,
      now() - (v_dia || ' days')::interval
    )
    returning id into v_hist_order_id;

    insert into public.order_items (order_id, product_id, nome_produto, quantidade, preco_unitario)
    values (v_hist_order_id, v_p1, 'Pizza Margherita', 1, 4200),
           (v_hist_order_id, v_p7, 'Guaraná 2 L', 1, 1200);
  end loop;
end $$;

-- 7. Vitrine da Home (protótipo v2): produtos do Burger Quintal e a loja inativa Marmitas da Dona Lia.
-- Bloco idempotente: pode ser executado sozinho no SQL Editor sem duplicar dados.
do $$
declare
  v_burger_id uuid := '11111111-1111-4111-8111-111111111102';
  v_lia_id uuid := '11111111-1111-4111-8111-111111111103';
  v_cat_burgers uuid := '22222222-2222-4222-8222-222222222204';
  v_cat_acomp uuid := '22222222-2222-4222-8222-222222222205';
  v_cat_shakes uuid := '22222222-2222-4222-8222-222222222206';
  v_cat_marmitas uuid := '22222222-2222-4222-8222-222222222207';
begin
  insert into public.establishments (
    id, nome, tipo_negocio, endereco, descricao, slug, codigo_conexao, taxa_entrega, ativo, cor_marca, icone_marca
  ) values (
    v_lia_id, 'Marmitas da Dona Lia', 'Marmitaria', 'Rua São José, 51 — Bairro Novo',
    'Comida caseira feita no dia, servida em marmitas generosas.',
    'marmitas-da-dona-lia', 'LIA905', 400, false, '#B4521E', '🍱'
  )
  on conflict (id) do nothing;

  insert into public.categories (id, establishment_id, nome) values
    (v_cat_burgers, v_burger_id, 'Hambúrgueres'),
    (v_cat_acomp, v_burger_id, 'Acompanhamentos'),
    (v_cat_shakes, v_burger_id, 'Milkshakes'),
    (v_cat_marmitas, v_lia_id, 'Marmitas')
  on conflict (id) do nothing;

  insert into public.products (id, establishment_id, category_id, nome, descricao, preco, icone_emoji, disponivel) values
    ('33333333-3333-4333-8333-333333333310', v_burger_id, v_cat_burgers, 'Quintal Clássico', 'Blend de 160 g, cheddar, alface, tomate e molho da casa no pão brioche.', 3200, '🍔', true),
    ('33333333-3333-4333-8333-333333333311', v_burger_id, v_cat_burgers, 'Bacon Duplo', 'Dois blends de 120 g, bacon crocante, cheddar duplo e cebola caramelizada.', 3900, '🥓', true),
    ('33333333-3333-4333-8333-333333333312', v_burger_id, v_cat_burgers, 'Veggie da Horta', 'Hambúrguer de grão-de-bico, rúcula, tomate seco e maionese verde.', 3000, '🥗', true),
    ('33333333-3333-4333-8333-333333333313', v_burger_id, v_cat_acomp, 'Batata rústica', 'Batatas com casca, alecrim e páprica, porção de 300 g.', 1600, '🍟', true),
    ('33333333-3333-4333-8333-333333333314', v_burger_id, v_cat_shakes, 'Milkshake de Ovomaltine', 'Sorvete de baunilha batido com Ovomaltine crocante, 400 ml.', 1800, '🥤', true),
    ('33333333-3333-4333-8333-333333333315', v_lia_id, v_cat_marmitas, 'Marmita de frango grelhado', 'Arroz, feijão, frango grelhado, farofa e salada.', 2200, '🍱', true),
    ('33333333-3333-4333-8333-333333333316', v_lia_id, v_cat_marmitas, 'Marmita de carne de sol', 'Arroz de leite, feijão verde, carne de sol acebolada e macaxeira.', 2600, '🍛', true)
  on conflict (id) do nothing;
end $$;
