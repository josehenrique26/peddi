// Serviço de criação e consulta de pedidos do cliente (Supabase PostgreSQL + fallback demo local).
import type { OrderRecord } from "@/lib/demo-orders";
import type { ItemCarrinho, TotaisCarrinho } from "@/lib/carrinho";
import { formatarTelefone } from "@/lib/format";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { CheckoutFormData } from "@/schemas/address";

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
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { autenticado: false, userId: null, nome: "", telefone: "" };
  }

  const { data: perfil } = await supabase
    .from("profiles")
    .select("nome, telefone")
    .eq("id", user.id)
    .maybeSingle();

  const nome =
    perfil?.nome ||
    (user.user_metadata?.nome as string | undefined) ||
    user.email?.split("@")[0] ||
    "";
  const telefoneBruto =
    perfil?.telefone || (user.user_metadata?.telefone as string | undefined) || "";

  return {
    autenticado: true,
    userId: user.id,
    nome,
    telefone: telefoneBruto ? formatarTelefone(telefoneBruto) : "",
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
