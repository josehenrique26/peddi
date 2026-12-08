// Serviço de criação, consulta e ações de pedidos do cliente (Supabase PostgreSQL + fallback demo local).
import { PEDIDOS_FALLBACK, type OrderItemRecord, type OrderRecord } from "@/lib/demo-orders";
import type { ItemCarrinho, TotaisCarrinho } from "@/lib/carrinho";
import { formatarTelefone, paraTimestamp } from "@/lib/format";
import { EMPRESA_FALLBACK, isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { CheckoutFormData } from "@/schemas/address";

export interface PedidoClienteRecord extends OrderRecord {
  establishments?: {
    nome?: string | null;
    slug?: string | null;
  } | null;
}

export const ESTADOS_EM_ANDAMENTO_CLIENTE = new Set([
  "recebido",
  "em_preparo",
  "pronto",
  "saiu_para_entrega",
  "em_entrega",
  "bloqueado",
]);

export const ESTADOS_CANCELAVEIS_PELO_CLIENTE = new Set([
  "recebido",
  "em_preparo",
]);

/** Verifica se o cliente ainda pode cancelar o pedido (apenas em 'recebido' ou 'em_preparo'). */
export function podeClienteCancelar(status: string): boolean {
  return ESTADOS_CANCELAVEIS_PELO_CLIENTE.has(status);
}

export const CHAVE_PEDIDOS_DEMO_CLIENTE = "peddi-demo-pedidos-cliente";

export class ErroSessaoExigida extends Error {
  constructor() {
    super("É necessário entrar na sua conta para finalizar o pedido.");
    this.name = "ErroSessaoExigida";
  }
}

export interface SessaoCliente {
  autenticado: boolean;
  userId: string | null;
  nome: string;
  telefone: string;
  establishmentId: string | null;
  role: "cliente" | "empresa" | "entregador";
}

export interface CriarPedidoParams {
  lojaId: string | null;
  itens: ItemCarrinho[];
  dados: CheckoutFormData;
  totais: TotaisCarrinho;
}

export interface PedidoCriadoResult {
  id: string;
  codigoCurto: string;
}

function gerarCodigoCurto(): string {
  const aleatorio = Math.floor(1000 + Math.random() * 9000);
  return `PED-${aleatorio}`;
}

/** Lê os pedidos criados localmente quando o ambiente roda sem chaves do Supabase. */
export function lerPedidosDemoLocais(): OrderRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const salvo = window.localStorage.getItem(CHAVE_PEDIDOS_DEMO_CLIENTE);
    return salvo ? (JSON.parse(salvo) as OrderRecord[]) : [];
  } catch {
    return [];
  }
}

export function salvarPedidosDemoLocais(pedidos: OrderRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHAVE_PEDIDOS_DEMO_CLIENTE, JSON.stringify(pedidos));
  } catch {
    // Ignora falhas de cota em modo anônimo
  }
}

/** Recupera a sessão atual do cliente e seus dados básicos de perfil para pré-preenchimento. */
export async function obterSessaoCliente(): Promise<SessaoCliente> {
  if (!isSupabaseConfigured) {
    return {
      autenticado: true,
      userId: "demo-cliente",
      nome: "Ana Beatriz Lima",
      telefone: "(83) 90000-0101",
      establishmentId: null,
      role: "cliente",
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      autenticado: false,
      userId: null,
      nome: "",
      telefone: "",
      establishmentId: null,
      role: "cliente",
    };
  }

  const { data: perfil } = await supabase
    .from("profiles")
    .select("nome, telefone, role, establishment_id")
    .eq("id", user.id)
    .maybeSingle();

  const nome =
    perfil?.nome ||
    (user.user_metadata?.nome as string | undefined) ||
    user.email?.split("@")[0] ||
    "";
  const telefoneBruto =
    perfil?.telefone || (user.user_metadata?.telefone as string | undefined) || "";
  const roleBruto = perfil?.role ?? user.user_metadata?.role;
  const role =
    roleBruto === "empresa" || roleBruto === "entregador"
      ? roleBruto
      : "cliente";

  return {
    autenticado: true,
    userId: user.id,
    nome,
    telefone: telefoneBruto ? formatarTelefone(telefoneBruto) : "",
    establishmentId: perfil?.establishment_id ?? null,
    role,
  };
}

/**
 * Grava o pedido em `orders` e seus respectivos itens em `order_items` (preservando preço histórico).
 * No banco real, a trigger `trg_historico_pedido` registra automaticamente o evento inicial em `order_history`.
 */
export async function criarPedidoCliente({
  lojaId,
  itens,
  dados,
  totais,
}: CriarPedidoParams): Promise<PedidoCriadoResult> {
  if (itens.length === 0) {
    throw new Error("Adicione ao menos um item ao carrinho antes de finalizar.");
  }

  const codigoCurto = gerarCodigoCurto();
  const enderecoCompleto = `${dados.logradouro.trim()}, ${dados.numero.trim()}`;
  const complementoLimpo = dados.complemento?.trim() || null;

  // Fallback local caso o ambiente esteja sem .env.local configurado
  if (!isSupabaseConfigured) {
    const agora = new Date().toISOString();
    const novoPedido: OrderRecord = {
      id: codigoCurto,
      codigo_curto: codigoCurto,
      establishment_id: lojaId,
      client_id: "demo-cliente",
      status: "recebido",
      nome_cliente: dados.nome.trim(),
      telefone: dados.telefone.trim(),
      cep: dados.cep.trim(),
      endereco: enderecoCompleto,
      bairro: dados.bairro.trim(),
      cidade: dados.cidade.trim(),
      complemento: complementoLimpo,
      forma_pagamento: dados.formaPagamento,
      subtotal: totais.subtotal,
      taxa_entrega: totais.taxaEntrega,
      total: totais.total,
      codigo_entrega: null,
      created_at: agora,
      order_items: itens.map((item, idx) => ({
        id: `item_${codigoCurto}_${idx}`,
        order_id: codigoCurto,
        product_id: item.produtoId,
        nome_produto: item.nome,
        quantidade: item.quantidade,
        preco_unitario: item.preco,
        observacao: item.observacao || null,
      })),
      order_history: [
        {
          id: `hist_${codigoCurto}_1`,
          order_id: codigoCurto,
          de_status: null,
          para_status: "recebido",
          autor_rotulo: "Cliente",
          nota: null,
          alterado_em: agora,
        },
      ],
    };

    const atuais = lerPedidosDemoLocais();
    salvarPedidosDemoLocais([novoPedido, ...atuais]);
    return { id: novoPedido.id, codigoCurto };
  }

  // Validação obrigatória de sessão autenticada no Supabase
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new ErroSessaoExigida();
  }

  // 1. Insere o cabeçalho do pedido em `orders` (aciona `trg_historico_pedido`)
  const { data: pedidoCriado, error: erroPedido } = await supabase
    .from("orders")
    .insert({
      codigo_curto: codigoCurto,
      establishment_id: lojaId,
      client_id: user.id,
      status: "recebido",
      nome_cliente: dados.nome.trim(),
      telefone: dados.telefone.trim(),
      cep: dados.cep.trim(),
      endereco: enderecoCompleto,
      bairro: dados.bairro.trim(),
      cidade: dados.cidade.trim(),
      complemento: complementoLimpo,
      forma_pagamento: dados.formaPagamento,
      subtotal: totais.subtotal,
      taxa_entrega: totais.taxaEntrega,
      total: totais.total,
    })
    .select("id, codigo_curto")
    .single();

  if (erroPedido || !pedidoCriado) {
    throw new Error(erroPedido?.message || "Não foi possível registrar o pedido.");
  }

  // 2. Insere os itens em `order_items` congelando o preço unitário e o nome praticados na compra
  const registrosItens = itens.map((item) => ({
    order_id: pedidoCriado.id,
    product_id: item.produtoId,
    nome_produto: item.nome,
    quantidade: item.quantidade,
    preco_unitario: item.preco,
    observacao: item.observacao || null,
  }));

  const { error: erroItens } = await supabase.from("order_items").insert(registrosItens);

  if (erroItens) {
    throw new Error(
      `Falha ao salvar os itens do pedido: ${erroItens.message}. Tente novamente.`,
    );
  }

  return {
    id: String(pedidoCriado.id),
    codigoCurto: String(pedidoCriado.codigo_curto || codigoCurto),
  };
}

/** Nome legível de um item do pedido (usa nome congelado ou relação com products). */
export function nomeItemDoPedido(item: OrderItemRecord): string {
  return item.nome_produto || item.products?.nome || "Item do cardápio";
}

/** Quantidade total de unidades somadas em um pedido. */
export function contarUnidadesPedido(pedido: OrderRecord): number {
  const itens = pedido.order_items ?? [];
  return itens.reduce((soma, item) => soma + (item.quantidade || 0), 0);
}

/** Texto resumido dos itens para exibição nos cartões (ex.: "1× Pizza Margherita · 1× Guaraná 2 L"). */
export function resumirItensPedido(pedido: OrderRecord): string {
  const itens = pedido.order_items ?? [];
  if (itens.length === 0) return "Ver detalhes dos itens no pedido";
  return itens
    .map((item) => `${item.quantidade}× ${nomeItemDoPedido(item)}`)
    .join(" · ");
}

/** Lista todos os pedidos pertencentes ao cliente autenticado, do mais recente ao mais antigo. */
export async function listarPedidosDoCliente(): Promise<PedidoClienteRecord[]> {
  if (!isSupabaseConfigured) {
    const locais = lerPedidosDemoLocais();
    const idsLocais = new Set(locais.map((p) => p.id));
    const combinados = [
      ...locais,
      ...PEDIDOS_FALLBACK.filter((p) => !idsLocais.has(p.id)),
    ].map((p) => ({
      ...p,
      establishments: { nome: EMPRESA_FALLBACK.nome, slug: EMPRESA_FALLBACK.slug },
    }));

    return combinados.sort(
      (a, b) => paraTimestamp(b.created_at) - paraTimestamp(a.created_at),
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from("orders")
    .select("*, establishments(nome, slug), order_items(*, products(nome, preco))")
    .eq("client_id", user.id)
    .order("created_at", { ascending: false });

  if (!error && data) {
    return data as PedidoClienteRecord[];
  }

  // Fallback seguro caso algum relacionamento opcional ainda não esteja populado
  const { data: basico, error: erroBasico } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("client_id", user.id)
    .order("created_at", { ascending: false });

  if (erroBasico) throw erroBasico;
  return (basico ?? []) as PedidoClienteRecord[];
}

/** Formata o endereço completo de entrega do pedido em linha única legível. */
export function formatarEnderecoPedido(pedido: OrderRecord): string {
  const partes = [pedido.endereco];
  if (pedido.complemento) partes.push(pedido.complemento);
  if (pedido.bairro) partes.push(pedido.bairro);
  if (pedido.cidade) partes.push(pedido.cidade);
  if (pedido.cep) partes.push(`CEP ${pedido.cep}`);
  return partes.filter(Boolean).join(" · ");
}

/** Busca um pedido específico com seus itens, histórico de transições e dados básicos da loja. */
export async function obterPedidoDetalhadoCliente(
  pedidoId: string,
): Promise<PedidoClienteRecord | null> {
  if (!pedidoId) return null;

  if (!isSupabaseConfigured) {
    const todos = await listarPedidosDoCliente();
    return todos.find((p) => p.id === pedidoId || p.codigo_curto === pedidoId) ?? null;
  }

  const { data, error } = await supabase
    .from("orders")
    .select(
      "*, establishments(nome, slug), order_items(*, products(nome, preco)), order_history(*)",
    )
    .eq("id", pedidoId)
    .maybeSingle();

  if (!error && data) {
    return data as PedidoClienteRecord;
  }

  // Fallback caso order_history ou establishments ainda não estejam disponíveis na consulta relacional
  const { data: basico, error: erroBasico } = await supabase
    .from("orders")
    .select("*, order_items(*, products(nome, preco))")
    .eq("id", pedidoId)
    .maybeSingle();

  if (erroBasico) throw erroBasico;
  return (basico as PedidoClienteRecord | null) ?? null;
}

/**
 * Cancela um pedido do próprio cliente enquanto o status ainda for 'recebido' ou 'em_preparo'.
 * Respeita a política RLS `orders_update_by_role` e aciona `trg_historico_pedido` automaticamente.
 */
export async function cancelarPedidoCliente(
  pedidoId: string,
  motivo?: string,
): Promise<void> {
  const motivoLimpo = motivo?.trim().slice(0, 140) || "Cancelado pelo cliente";

  if (!isSupabaseConfigured) {
    const todos = await listarPedidosDoCliente();
    const alvo = todos.find((p) => p.id === pedidoId);
    if (!alvo) throw new Error("Pedido não encontrado.");
    if (!podeClienteCancelar(alvo.status)) {
      throw new Error("Este pedido já avançou e não pode mais ser cancelado.");
    }

    const agora = new Date().toISOString();
    const atualizado: OrderRecord = {
      ...alvo,
      status: "cancelado",
      motivo_falha: motivoLimpo,
      order_history: [
        ...(alvo.order_history ?? []),
        {
          id: `hist_cancel_${Date.now()}`,
          order_id: alvo.id,
          de_status: alvo.status,
          para_status: "cancelado",
          autor_rotulo: "Cliente",
          nota: motivoLimpo,
          alterado_em: agora,
        },
      ],
    };

    const locais = lerPedidosDemoLocais().filter((p) => p.id !== pedidoId);
    salvarPedidosDemoLocais([atualizado, ...locais]);
    return;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new ErroSessaoExigida();
  }

  const { data: atualizado, error } = await supabase
    .from("orders")
    .update({
      status: "cancelado",
      motivo_falha: motivoLimpo,
    })
    .eq("id", pedidoId)
    .eq("client_id", user.id)
    .in("status", ["recebido", "em_preparo"])
    .select("id, status")
    .maybeSingle();

  if (error) {
    throw new Error(error.message || "Não foi possível cancelar o pedido.");
  }

  if (!atualizado) {
    throw new Error(
      "Este pedido já avançou no preparo e não pode mais ser cancelado pelo aplicativo.",
    );
  }
}
