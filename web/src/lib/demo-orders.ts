// Dados de fallback equivalentes ao seed.sql / vanilla/src/data/seed.js
// Usados automaticamente caso o ambiente local esteja rodando sem variáveis do Supabase configuradas.

export interface OrderItemRecord {
  id: string;
  order_id: string;
  product_id?: string | null;
  nome_produto?: string | null;
  quantidade: number;
  preco_unitario: number;
  observacao?: string | null;
  products?: {
    nome?: string;
    preco?: number;
  } | null;
}

export interface OrderHistoryRecord {
  id: string;
  order_id: string;
  de_status?: string | null;
  para_status: string;
  autor_rotulo?: string | null;
  nota?: string | null;
  alterado_em: string;
}

export interface OrderRecord {
  id: string;
  codigo_curto?: string | null;
  establishment_id?: string | null;
  client_id?: string | null;
  delivery_id?: string | null;
  status: string;
  nome_cliente: string;
  telefone: string;
  cep?: string | null;
  endereco: string;
  bairro: string;
  cidade?: string | null;
  complemento?: string | null;
  forma_pagamento: string;
  subtotal?: number;
  taxa_entrega: number;
  total: number;
  codigo_entrega?: string | null;
  tentativas?: number;
  motivo_falha?: string | null;
  created_at: string;
  order_items?: OrderItemRecord[];
  order_history?: OrderHistoryRecord[];
}

const atrasIso = (min: number) => new Date(Date.now() - min * 60000).toISOString();

export const PEDIDOS_FALLBACK: OrderRecord[] = [
  {
    id: "PED-1011",
    codigo_curto: "PED-1011",
    status: "recebido",
    nome_cliente: "Ana Beatriz Lima",
    telefone: "(83) 90000-0101",
    endereco: "Rua das Acácias, 120",
    bairro: "Jardim Camélia",
    complemento: "Apto 302",
    forma_pagamento: "pix",
    subtotal: 7600,
    taxa_entrega: 600,
    total: 8200,
    codigo_entrega: "4819",
    created_at: atrasIso(4),
    order_items: [
      { id: "it_1", order_id: "PED-1011", nome_produto: "Pizza Calabresa", quantidade: 1, preco_unitario: 4600, observacao: "Sem cebola, por favor" },
      { id: "it_2", order_id: "PED-1011", nome_produto: "Brownie com sorvete", quantidade: 2, preco_unitario: 1500 },
    ],
    order_history: [
      { id: "h_1", order_id: "PED-1011", de_status: null, para_status: "recebido", autor_rotulo: "Cliente", alterado_em: atrasIso(4) },
    ],
  },
  {
    id: "PED-1010",
    codigo_curto: "PED-1010",
    status: "em_preparo",
    nome_cliente: "Larissa Gomes",
    telefone: "(83) 90000-0105",
    endereco: "Travessa do Porto, 9",
    bairro: "Centro",
    complemento: "Fundos",
    forma_pagamento: "pix",
    subtotal: 10600,
    taxa_entrega: 600,
    total: 11200,
    codigo_entrega: "7231",
    created_at: atrasIso(16),
    order_items: [
      { id: "it_3", order_id: "PED-1010", nome_produto: "Pizza Margherita", quantidade: 1, preco_unitario: 4200 },
      { id: "it_4", order_id: "PED-1010", nome_produto: "Pizza Quatro Queijos", quantidade: 1, preco_unitario: 5200, observacao: "Borda bem assada" },
      { id: "it_5", order_id: "PED-1010", nome_produto: "Guaraná 2 L", quantidade: 1, preco_unitario: 1200 },
    ],
    order_history: [
      { id: "h_2", order_id: "PED-1010", de_status: null, para_status: "recebido", autor_rotulo: "Cliente", alterado_em: atrasIso(16) },
      { id: "h_3", order_id: "PED-1010", de_status: "recebido", para_status: "em_preparo", autor_rotulo: "Estabelecimento", alterado_em: atrasIso(8) },
    ],
  },
  {
    id: "PED-1006",
    codigo_curto: "PED-1006",
    status: "pronto",
    nome_cliente: "Ana Beatriz Lima",
    telefone: "(83) 90000-0101",
    endereco: "Rua das Acácias, 120",
    bairro: "Jardim Camélia",
    complemento: "Apto 302",
    forma_pagamento: "pix",
    subtotal: 6100,
    taxa_entrega: 600,
    total: 6700,
    codigo_entrega: "3190",
    created_at: atrasIso(50),
    order_items: [
      { id: "it_6", order_id: "PED-1006", nome_produto: "Pizza Quatro Queijos", quantidade: 1, preco_unitario: 5200 },
      { id: "it_7", order_id: "PED-1006", nome_produto: "Suco de laranja 400 ml", quantidade: 1, preco_unitario: 900 },
    ],
    order_history: [
      { id: "h_4", order_id: "PED-1006", de_status: null, para_status: "recebido", autor_rotulo: "Cliente", alterado_em: atrasIso(50) },
      { id: "h_5", order_id: "PED-1006", de_status: "recebido", para_status: "em_preparo", autor_rotulo: "Estabelecimento", alterado_em: atrasIso(34) },
      { id: "h_6", order_id: "PED-1006", de_status: "em_preparo", para_status: "pronto", autor_rotulo: "Estabelecimento", alterado_em: atrasIso(18) },
    ],
  },
  {
    id: "PED-1007",
    codigo_curto: "PED-1007",
    status: "pronto",
    nome_cliente: "Marcos Vinícius Rocha",
    telefone: "(83) 90000-0102",
    endereco: "Av. Central, 455",
    bairro: "Centro",
    complemento: "",
    forma_pagamento: "cartao",
    subtotal: 8400,
    taxa_entrega: 600,
    total: 9000,
    codigo_entrega: "5582",
    created_at: atrasIso(46),
    order_items: [
      { id: "it_8", order_id: "PED-1007", nome_produto: "Pizza Margherita", quantidade: 2, preco_unitario: 4200 },
    ],
    order_history: [
      { id: "h_7", order_id: "PED-1007", de_status: null, para_status: "recebido", autor_rotulo: "Cliente", alterado_em: atrasIso(46) },
      { id: "h_8", order_id: "PED-1007", de_status: "recebido", para_status: "em_preparo", autor_rotulo: "Estabelecimento", alterado_em: atrasIso(30) },
      { id: "h_9", order_id: "PED-1007", de_status: "em_preparo", para_status: "pronto", autor_rotulo: "Estabelecimento", alterado_em: atrasIso(12) },
    ],
  },
  {
    id: "PED-1003",
    codigo_curto: "PED-1003",
    status: "saiu_para_entrega",
    nome_cliente: "Juliana Teixeira",
    telefone: "(83) 90000-0103",
    endereco: "Rua do Sol, 78",
    bairro: "Bairro Novo",
    complemento: "Casa 2",
    forma_pagamento: "pix",
    subtotal: 11000,
    taxa_entrega: 600,
    total: 11600,
    codigo_entrega: "6412",
    created_at: atrasIso(75),
    order_items: [
      { id: "it_9", order_id: "PED-1003", nome_produto: "Pizza Portuguesa", quantidade: 2, preco_unitario: 4900 },
      { id: "it_10", order_id: "PED-1003", nome_produto: "Guaraná 2 L", quantidade: 1, preco_unitario: 1200 },
    ],
    order_history: [
      { id: "h_10", order_id: "PED-1003", de_status: null, para_status: "recebido", autor_rotulo: "Cliente", alterado_em: atrasIso(75) },
      { id: "h_11", order_id: "PED-1003", de_status: "recebido", para_status: "em_preparo", autor_rotulo: "Estabelecimento", alterado_em: atrasIso(60) },
      { id: "h_12", order_id: "PED-1003", de_status: "em_preparo", para_status: "pronto", autor_rotulo: "Estabelecimento", alterado_em: atrasIso(35) },
      { id: "h_13", order_id: "PED-1003", de_status: "pronto", para_status: "saiu_para_entrega", autor_rotulo: "Entregador", alterado_em: atrasIso(20) },
    ],
  },
  {
    id: "PED-1005",
    codigo_curto: "PED-1005",
    status: "entregue",
    nome_cliente: "Larissa Gomes",
    telefone: "(83) 90000-0105",
    endereco: "Travessa do Porto, 9",
    bairro: "Centro",
    complemento: "Fundos",
    forma_pagamento: "pix",
    subtotal: 6400,
    taxa_entrega: 600,
    total: 7000,
    codigo_entrega: "1184",
    created_at: atrasIso(90),
    order_items: [
      { id: "it_11", order_id: "PED-1005", nome_produto: "Pizza Calabresa", quantidade: 1, preco_unitario: 4600 },
      { id: "it_12", order_id: "PED-1005", nome_produto: "Suco de laranja 400 ml", quantidade: 2, preco_unitario: 900 },
    ],
    order_history: [
      { id: "h_14", order_id: "PED-1005", de_status: null, para_status: "recebido", autor_rotulo: "Cliente", alterado_em: atrasIso(90) },
      { id: "h_15", order_id: "PED-1005", de_status: "saiu_para_entrega", para_status: "entregue", autor_rotulo: "Entregador", alterado_em: atrasIso(10) },
    ],
  },
  {
    id: "PED-1012",
    codigo_curto: "PED-1012",
    status: "rejeitado",
    nome_cliente: "Marcos Vinícius Rocha",
    telefone: "(83) 90000-0102",
    endereco: "Av. Central, 455",
    bairro: "Centro",
    complemento: "",
    forma_pagamento: "pix",
    subtotal: 6800,
    taxa_entrega: 600,
    total: 7400,
    motivo_falha: "Camarão em falta hoje. Pedimos desculpas, o item volta ao cardápio assim que chegar.",
    created_at: atrasIso(180),
    order_items: [
      { id: "it_13", order_id: "PED-1012", nome_produto: "Pizza de Camarão", quantidade: 1, preco_unitario: 6800 },
    ],
    order_history: [
      { id: "h_16", order_id: "PED-1012", de_status: null, para_status: "recebido", autor_rotulo: "Cliente", alterado_em: atrasIso(180) },
      { id: "h_17", order_id: "PED-1012", de_status: "recebido", para_status: "rejeitado", autor_rotulo: "Estabelecimento", nota: "Camarão em falta hoje. Pedimos desculpas, o item volta ao cardápio assim que chegar.", alterado_em: atrasIso(175) },
    ],
  },
];
