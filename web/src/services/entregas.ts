// Serviço do Perfil Entregador (RF-ENT-11, RF-ENT-12 e RF-ENT-13)
// Concentra consultas de pedidos prontos, viagem ativa e chamadas às RPCs transacionais no Supabase.
import { supabase } from "@/lib/supabase";

export const LIMITE_PEDIDOS_VIAGEM = 3;
export const LIMITE_TENTATIVAS_CODIGO = 3;

export const MOTIVOS_FALHA_ENTREGA = [
  {
    id: "cliente_ausente",
    titulo: "Cliente ausente",
    descricao: "Ninguém atendeu no endereço após tentativas de contato.",
  },
  {
    id: "endereco_nao_encontrado",
    titulo: "Endereço não encontrado",
    descricao: "Rua, número ou localidade inacessível ou inexistente.",
  },
  {
    id: "codigo_perdido",
    titulo: "Código perdido / cliente sem código",
    descricao: "Cliente sem celular ou impossibilitado de informar os 4 dígitos.",
  },
  {
    id: "outro",
    titulo: "Outro motivo",
    descricao: "Descreva o ocorrido com detalhes.",
  },
] as const;

export type MotivoFalhaId = (typeof MOTIVOS_FALHA_ENTREGA)[number]["id"];

export interface PedidoDisponivel {
  id: string;
  codigo_curto: string | null;
  bairro: string;
  total: number;
  status: string;
  created_at: string;
  quantidade_itens: number;
  estabelecimento_nome: string | null;
}

export interface ItemParada {
  id: string;
  nome_produto: string | null;
  quantidade: number;
  observacao: string | null;
}

export interface ParadaViagem {
  id: string;
  codigo_curto: string | null;
  delivery_id: string | null;
  status: string;
  nome_cliente: string;
  telefone: string;
  cep: string | null;
  endereco: string;
  bairro: string;
  cidade: string | null;
  complemento: string | null;
  forma_pagamento: string;
  total: number;
  tentativas: number;
  motivo_falha: string | null;
  created_at: string;
  itens: ItemParada[];
}

export interface ViagemAtiva {
  id: string;
  entregador_id: string | null;
  status: "em_andamento" | "finalizada";
  iniciada_em: string;
  finalizada_em: string | null;
  paradas: ParadaViagem[];
}

export interface ResultadoConfirmarEntrega {
  ok: boolean;
  status?: string;
  bloqueado?: boolean;
  tentativas?: number;
  restantes?: number;
  erro?: string;
}

export interface ResultadoRegistrarFalha {
  ok: boolean;
  status?: string;
}

export const ESTADOS_PARADA_FINALIZADA = new Set([
  "entregue",
  "cancelado",
  "nao_concluido",
]);

export function paradaEstaFinalizada(status: string): boolean {
  return ESTADOS_PARADA_FINALIZADA.has(status);
}

async function obterUsuarioAtualId(): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/**
 * RF-ENT-11: Lista pedidos com status 'pronto' e sem viagem atribuída.
 * Privacidade ativa: seleciona apenas campos permitidos (sem nome do cliente, rua ou telefone).
 */
export async function listarPedidosDisponiveis(): Promise<PedidoDisponivel[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, codigo_curto, bairro, total, status, created_at, order_items(quantidade), establishments(nome)"
    )
    .eq("status", "pronto")
    .is("delivery_id", null)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message || "Erro ao buscar pedidos prontos.");

  return (data || []).map((row: any) => {
    const itens = Array.isArray(row.order_items) ? row.order_items : [];
    const quantidadeItens = itens.reduce(
      (acc: number, item: { quantidade?: number }) => acc + (Number(item.quantidade) || 0),
      0
    );
    const est = Array.isArray(row.establishments)
      ? row.establishments[0]
      : row.establishments;

    return {
      id: row.id,
      codigo_curto: row.codigo_curto ?? null,
      bairro: row.bairro || "Bairro não informado",
      total: Number(row.total) || 0,
      status: row.status,
      created_at: row.created_at,
      quantidade_itens: quantidadeItens,
      estabelecimento_nome: est?.nome ?? null,
    };
  });
}

/**
 * RF-ENT-12 & RF-ENT-08: Busca a viagem 'em_andamento' do entregador autenticado
 * com todas as paradas (incluindo concluídas/bloqueadas) e dados completos de rota.
 */
export async function buscarViagemAtiva(): Promise<ViagemAtiva | null> {
  const courierId = await obterUsuarioAtualId();

  let query = supabase
    .from("deliveries")
    .select("id, entregador_id, status, iniciada_em, finalizada_em")
    .eq("status", "em_andamento")
    .order("iniciada_em", { ascending: false })
    .limit(1);

  if (courierId) {
    query = query.eq("entregador_id", courierId);
  }

  const { data: deliveries, error: errDelivery } = await query;
  if (errDelivery) throw new Error(errDelivery.message || "Erro ao consultar viagem ativa.");

  const viagem = deliveries?.[0];
  if (!viagem) return null;

  const { data: orders, error: errOrders } = await supabase
    .from("orders")
    .select(
      "id, codigo_curto, delivery_id, status, nome_cliente, telefone, cep, endereco, bairro, cidade, complemento, forma_pagamento, total, tentativas, motivo_falha, created_at, order_items(id, nome_produto, quantidade, observacao)"
    )
    .eq("delivery_id", viagem.id)
    .order("created_at", { ascending: true });

  if (errOrders) throw new Error(errOrders.message || "Erro ao carregar paradas da viagem.");

  const paradas: ParadaViagem[] = (orders || []).map((row: any) => ({
    id: row.id,
    codigo_curto: row.codigo_curto ?? null,
    delivery_id: row.delivery_id ?? null,
    status: row.status,
    nome_cliente: row.nome_cliente || "Cliente",
    telefone: row.telefone || "",
    cep: row.cep ?? null,
    endereco: row.endereco || "",
    bairro: row.bairro || "",
    cidade: row.cidade ?? null,
    complemento: row.complemento ?? null,
    forma_pagamento: row.forma_pagamento || "pix",
    total: Number(row.total) || 0,
    tentativas: Number(row.tentativas) || 0,
    motivo_falha: row.motivo_falha ?? null,
    created_at: row.created_at,
    itens: Array.isArray(row.order_items)
      ? row.order_items.map((item: any) => ({
          id: item.id,
          nome_produto: item.nome_produto ?? "Item",
          quantidade: Number(item.quantidade) || 1,
          observacao: item.observacao ?? null,
        }))
      : [],
  }));

  return {
    id: viagem.id,
    entregador_id: viagem.entregador_id ?? null,
    status: viagem.status,
    iniciada_em: viagem.iniciada_em,
    finalizada_em: viagem.finalizada_em ?? null,
    paradas,
  };
}

/**
 * RF-ENT-11: Inicia viagem de forma atômica via Stored Procedure (RPC) `iniciar_viagem`.
 * Executa lock pessimista FOR UPDATE no banco, gera códigos de 4 dígitos e bloqueia viagem simultânea.
 */
export async function iniciarViagemRpc(orderIds: string[]): Promise<string> {
  if (orderIds.length === 0) {
    throw new Error("Selecione pelo menos 1 pedido para iniciar a viagem.");
  }
  if (orderIds.length > LIMITE_PEDIDOS_VIAGEM) {
    throw new Error(`Você pode selecionar no máximo ${LIMITE_PEDIDOS_VIAGEM} pedidos por viagem.`);
  }

  const courierId = await obterUsuarioAtualId();
  if (!courierId) {
    throw new Error("Sessão expirada. Faça login novamente como entregador.");
  }

  const { data, error } = await supabase.rpc("iniciar_viagem", {
    p_order_ids: orderIds,
    p_courier_id: courierId,
  });

  if (error) {
    throw new Error(error.message || "Não foi possível iniciar a viagem.");
  }

  return String(data);
}

/**
 * RF-ENT-13: Valida o código de 4 dígitos via RPC `confirmar_entrega`.
 * Controla limite de 3 tentativas, bloqueio automático e finalização da viagem no banco.
 */
export async function confirmarEntregaRpc(
  orderId: string,
  codigo: string
): Promise<ResultadoConfirmarEntrega> {
  const courierId = await obterUsuarioAtualId();
  if (!courierId) {
    throw new Error("Sessão expirada. Faça login novamente como entregador.");
  }

  const { data, error } = await supabase.rpc("confirmar_entrega", {
    p_order_id: orderId,
    p_codigo: codigo.trim(),
    p_courier_id: courierId,
  });

  if (error) {
    throw new Error(error.message || "Erro ao validar código de entrega.");
  }

  return (data ?? { ok: false, erro: "Resposta inesperada do servidor." }) as ResultadoConfirmarEntrega;
}

/**
 * RF-ENT-13: Registra falha na entrega via RPC `registrar_falha_entrega`.
 * Salva o motivo em `orders.motivo_falha`, altera status para `nao_concluido` e encerra a viagem se for a última parada.
 */
export async function registrarFalhaEntregaRpc(
  orderId: string,
  motivo: string
): Promise<ResultadoRegistrarFalha> {
  const texto = motivo.trim();
  if (texto.length < 5) {
    throw new Error("Descreva o motivo da falha (mínimo de 5 caracteres).");
  }

  const courierId = await obterUsuarioAtualId();
  if (!courierId) {
    throw new Error("Sessão expirada. Faça login novamente como entregador.");
  }

  const { data, error } = await supabase.rpc("registrar_falha_entrega", {
    p_order_id: orderId,
    p_motivo: texto,
    p_courier_id: courierId,
  });

  if (error) {
    throw new Error(error.message || "Não foi possível registrar a falha na entrega.");
  }

  return (data ?? { ok: true, status: "nao_concluido" }) as ResultadoRegistrarFalha;
}

/** Monta URL de navegação externa no Google Maps para o endereço completo da parada. */
export function urlGoogleMaps(parada: Pick<ParadaViagem, "endereco" | "bairro" | "cidade" | "cep">): string {
  const partes = [parada.endereco, parada.bairro, parada.cidade, parada.cep].filter(Boolean);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(partes.join(", "))}`;
}

/** Monta URL de navegação externa no Waze para o endereço completo da parada. */
export function urlWaze(parada: Pick<ParadaViagem, "endereco" | "bairro" | "cidade">): string {
  const partes = [parada.endereco, parada.bairro, parada.cidade].filter(Boolean);
  return `https://waze.com/ul?q=${encodeURIComponent(partes.join(", "))}&navigate=yes`;
}
