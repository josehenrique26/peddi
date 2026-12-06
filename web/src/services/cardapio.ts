// Serviço de dados do cardápio (Supabase PostgreSQL + fallback equivalente ao seed.sql).
import {
  EMPRESA_FALLBACK,
  type EstablishmentRecord,
  isSupabaseConfigured,
  supabase,
} from "@/lib/supabase";
import type { CategoriaRecord, ProdutoRecord } from "@/lib/cardapio";

const FORNO_ID = EMPRESA_FALLBACK.id;
const COLUNAS_ESTABELECIMENTO_PUBLICO =
  "id, nome, tipo_negocio, endereco, descricao, slug, logo_url, cor_marca, icone_marca, taxa_entrega, ativo, created_at";

export const CATEGORIAS_FALLBACK: CategoriaRecord[] = [
  { id: "22222222-2222-4222-8222-222222222201", establishment_id: FORNO_ID, nome: "Pizzas" },
  { id: "22222222-2222-4222-8222-222222222202", establishment_id: FORNO_ID, nome: "Sobremesas" },
  { id: "22222222-2222-4222-8222-222222222203", establishment_id: FORNO_ID, nome: "Bebidas" },
];

export const PRODUTOS_FALLBACK: ProdutoRecord[] = [
  {
    id: "33333333-3333-4333-8333-333333333301",
    establishment_id: FORNO_ID,
    category_id: "22222222-2222-4222-8222-222222222201",
    nome: "Pizza Margherita",
    descricao: "Molho de tomate artesanal, muçarela de búfala, manjericão fresco e azeite.",
    preco: 4200,
    imagem_url: null,
    icone_emoji: "🍕",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    establishment_id: FORNO_ID,
    category_id: "22222222-2222-4222-8222-222222222201",
    nome: "Pizza Calabresa",
    descricao: "Calabresa artesanal fatiada, cebola roxa, azeitonas e orégano.",
    preco: 4600,
    imagem_url: null,
    icone_emoji: "🍕",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333303",
    establishment_id: FORNO_ID,
    category_id: "22222222-2222-4222-8222-222222222201",
    nome: "Pizza Quatro Queijos",
    descricao: "Muçarela, provolone, gorgonzola e parmesão sobre molho branco.",
    preco: 5200,
    imagem_url: null,
    icone_emoji: "🧀",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333304",
    establishment_id: FORNO_ID,
    category_id: "22222222-2222-4222-8222-222222222201",
    nome: "Pizza Portuguesa",
    descricao: "Presunto, ovo, cebola, pimentão, ervilha e azeitonas.",
    preco: 4900,
    imagem_url: null,
    icone_emoji: "🍕",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333305",
    establishment_id: FORNO_ID,
    category_id: "22222222-2222-4222-8222-222222222201",
    nome: "Pizza de Camarão",
    descricao: "Camarão salteado no alho, catupiry e cebolinha.",
    preco: 6800,
    imagem_url: null,
    icone_emoji: "🍤",
    disponivel: false,
  },
  {
    id: "33333333-3333-4333-8333-333333333306",
    establishment_id: FORNO_ID,
    category_id: "22222222-2222-4222-8222-222222222202",
    nome: "Pizza Doce de Chocolate",
    descricao: "Chocolate ao leite derretido com morangos frescos.",
    preco: 3800,
    imagem_url: null,
    icone_emoji: "🍫",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333309",
    establishment_id: FORNO_ID,
    category_id: "22222222-2222-4222-8222-222222222202",
    nome: "Brownie com sorvete",
    descricao: "Brownie quente de chocolate meio amargo com bola de creme.",
    preco: 1500,
    imagem_url: null,
    icone_emoji: "🍰",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333307",
    establishment_id: FORNO_ID,
    category_id: "22222222-2222-4222-8222-222222222203",
    nome: "Guaraná 2 L",
    descricao: "Refrigerante gelado, garrafa de 2 litros.",
    preco: 1200,
    imagem_url: null,
    icone_emoji: "🥤",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333308",
    establishment_id: FORNO_ID,
    category_id: "22222222-2222-4222-8222-222222222203",
    nome: "Suco de laranja 400 ml",
    descricao: "Laranja espremida na hora, sem açúcar.",
    preco: 900,
    imagem_url: null,
    icone_emoji: "🧃",
    disponivel: true,
  },
];

function normalizarEstabelecimento(raw: Record<string, unknown>): EstablishmentRecord {
  return {
    id: String(raw.id ?? EMPRESA_FALLBACK.id),
    owner_id: (raw.owner_id as string | null) ?? null,
    nome: String(raw.nome || EMPRESA_FALLBACK.nome),
    tipo_negocio: String(raw.tipo_negocio || EMPRESA_FALLBACK.tipo_negocio),
    endereco: String(raw.endereco || EMPRESA_FALLBACK.endereco),
    descricao: String(raw.descricao ?? ""),
    slug: String(raw.slug || EMPRESA_FALLBACK.slug),
    logo_url: (raw.logo_url as string | null) ?? null,
    cor_marca: String(raw.cor_marca || "#FF6A1A"),
    icone_marca: String(raw.icone_marca || "🍕"),
    taxa_entrega: typeof raw.taxa_entrega === "number" ? raw.taxa_entrega : 600,
    ativo: typeof raw.ativo === "boolean" ? raw.ativo : true,
    codigo_conexao: String(raw.codigo_conexao || "VILA482"),
  };
}

/** Busca o estabelecimento pelo slug informado (ex.: ?empresa=forno-da-vila) ou a loja principal ativa. */
export async function obterLojaDoCardapio(slug?: string | null): Promise<EstablishmentRecord> {
  if (!isSupabaseConfigured) return EMPRESA_FALLBACK;

  if (slug) {
    const { data, error } = await supabase
      .from("establishments")
      .select(COLUNAS_ESTABELECIMENTO_PUBLICO)
      .eq("slug", slug)
      .maybeSingle();

    if (!error && data) return normalizarEstabelecimento(data);
  }

  const { data, error } = await supabase
    .from("establishments")
    .select(COLUNAS_ESTABELECIMENTO_PUBLICO)
    .order("ativo", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data ? normalizarEstabelecimento(data) : EMPRESA_FALLBACK;
}

/** Busca um estabelecimento específico por UUID (usado no carrinho e avisos de conflito de loja). */
export async function obterLojaPorId(lojaId?: string | null): Promise<EstablishmentRecord> {
  if (!isSupabaseConfigured || !lojaId) return EMPRESA_FALLBACK;

  const { data, error } = await supabase
    .from("establishments")
    .select(COLUNAS_ESTABELECIMENTO_PUBLICO)
    .eq("id", lojaId)
    .maybeSingle();

  if (error || !data) return obterLojaDoCardapio();
  return normalizarEstabelecimento(data);
}

/** Lista as categorias do estabelecimento informado. */
export async function listarCategoriasDaLoja(lojaId: string): Promise<CategoriaRecord[]> {
  if (!isSupabaseConfigured) return CATEGORIAS_FALLBACK;

  const { data, error } = await supabase
    .from("categories")
    .select("id, establishment_id, nome")
    .eq("establishment_id", lojaId);

  if (error) throw error;
  return (data ?? []) as CategoriaRecord[];
}

/** Lista os produtos cadastrados no estabelecimento informado. */
export async function listarProdutosDaLoja(lojaId: string): Promise<ProdutoRecord[]> {
  if (!isSupabaseConfigured) return PRODUTOS_FALLBACK;

  const { data, error } = await supabase
    .from("products")
    .select(
      "id, establishment_id, category_id, nome, descricao, preco, imagem_url, icone_emoji, disponivel",
    )
    .eq("establishment_id", lojaId)
    .order("created_at", { ascending: true });

  if (error) throw error;

  return (data ?? []).map((item) => ({
    id: String(item.id),
    establishment_id: String(item.establishment_id ?? lojaId),
    category_id: item.category_id ? String(item.category_id) : null,
    nome: String(item.nome),
    descricao: String(item.descricao ?? ""),
    preco: Number(item.preco ?? 0),
    imagem_url: item.imagem_url ? String(item.imagem_url) : null,
    icone_emoji: String(item.icone_emoji || "🍕"),
    disponivel: Boolean(item.disponivel ?? true),
  }));
}
