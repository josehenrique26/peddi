// Serviço de dados do cardápio (Supabase PostgreSQL + fallback equivalente ao seed.sql).
import {
  EMPRESA_FALLBACK,
  type EstablishmentRecord,
  isSupabaseConfigured,
  supabase,
} from "@/lib/supabase";
import type { CategoriaRecord, ProdutoRecord } from "@/lib/cardapio";

const FORNO_ID = EMPRESA_FALLBACK.id;
export const COLUNAS_ESTABELECIMENTO_PUBLICO =
  "id, nome, tipo_negocio, endereco, descricao, slug, logo_url, cor_marca, icone_marca, taxa_entrega, ativo, created_at";
const BURGER_ID = "11111111-1111-4111-8111-111111111102";
const LIA_ID = "11111111-1111-4111-8111-111111111103";

export const LOJAS_FALLBACK_CARDAPIO: EstablishmentRecord[] = [
  EMPRESA_FALLBACK,
  {
    id: BURGER_ID,
    owner_id: null,
    nome: "Burger Quintal",
    tipo_negocio: "Hamburgueria",
    endereco: "Av. Beira Rio, 880 — Jardim Camélia",
    descricao: "Hambúrgueres artesanais, batata rústica e milkshakes feitos na hora.",
    slug: "burger-quintal",
    logo_url: null,
    cor_marca: "#2E9E5B",
    icone_marca: "🍔",
    taxa_entrega: 500,
    ativo: true,
    codigo_conexao: "BURG731",
  },
  {
    id: LIA_ID,
    owner_id: null,
    nome: "Marmitas da Dona Lia",
    tipo_negocio: "Marmitaria",
    endereco: "Rua São José, 51 — Bairro Novo",
    descricao: "Comida caseira feita no dia, servida em marmitas generosas.",
    slug: "marmitas-dona-lia",
    logo_url: null,
    cor_marca: "#C99700",
    icone_marca: "🍱",
    taxa_entrega: 400,
    ativo: false,
    codigo_conexao: "LIA905",
  },
];

export const CATEGORIAS_FALLBACK: CategoriaRecord[] = [
  { id: "22222222-2222-4222-8222-222222222201", establishment_id: FORNO_ID, nome: "Pizzas" },
  { id: "22222222-2222-4222-8222-222222222202", establishment_id: FORNO_ID, nome: "Sobremesas" },
  { id: "22222222-2222-4222-8222-222222222203", establishment_id: FORNO_ID, nome: "Bebidas" },
  { id: "22222222-2222-4222-8222-222222222204", establishment_id: BURGER_ID, nome: "Hambúrgueres" },
  { id: "22222222-2222-4222-8222-222222222205", establishment_id: BURGER_ID, nome: "Acompanhamentos" },
  { id: "22222222-2222-4222-8222-222222222206", establishment_id: BURGER_ID, nome: "Milkshakes" },
  { id: "22222222-2222-4222-8222-222222222207", establishment_id: LIA_ID, nome: "Marmitas" },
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

const PRODUTOS_OUTRAS_LOJAS_FALLBACK: ProdutoRecord[] = [
  {
    id: "33333333-3333-4333-8333-333333333310",
    establishment_id: BURGER_ID,
    category_id: "22222222-2222-4222-8222-222222222204",
    nome: "Quintal Clássico",
    descricao: "Blend de 160 g, cheddar, alface, tomate e molho da casa no pão brioche.",
    preco: 3200,
    imagem_url: null,
    icone_emoji: "🍔",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333311",
    establishment_id: BURGER_ID,
    category_id: "22222222-2222-4222-8222-222222222204",
    nome: "Bacon Duplo",
    descricao: "Dois blends de 120 g, bacon crocante, cheddar duplo e cebola caramelizada.",
    preco: 3900,
    imagem_url: null,
    icone_emoji: "🥓",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333312",
    establishment_id: BURGER_ID,
    category_id: "22222222-2222-4222-8222-222222222204",
    nome: "Veggie da Horta",
    descricao: "Hambúrguer de grão-de-bico, rúcula, tomate seco e maionese verde.",
    preco: 3000,
    imagem_url: null,
    icone_emoji: "🥗",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333313",
    establishment_id: BURGER_ID,
    category_id: "22222222-2222-4222-8222-222222222205",
    nome: "Batata rústica",
    descricao: "Batatas com casca, alecrim e páprica, porção de 300 g.",
    preco: 1600,
    imagem_url: null,
    icone_emoji: "🍟",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333314",
    establishment_id: BURGER_ID,
    category_id: "22222222-2222-4222-8222-222222222206",
    nome: "Milkshake de Ovomaltine",
    descricao: "Sorvete de baunilha batido com Ovomaltine crocante, 400 ml.",
    preco: 1800,
    imagem_url: null,
    icone_emoji: "🥤",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333315",
    establishment_id: LIA_ID,
    category_id: "22222222-2222-4222-8222-222222222207",
    nome: "Marmita de frango grelhado",
    descricao: "Arroz, feijão, frango grelhado, farofa e salada.",
    preco: 2200,
    imagem_url: null,
    icone_emoji: "🍱",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333316",
    establishment_id: LIA_ID,
    category_id: "22222222-2222-4222-8222-222222222207",
    nome: "Marmita de carne de sol",
    descricao: "Arroz de leite, feijão verde, carne de sol acebolada e macaxeira.",
    preco: 2600,
    imagem_url: null,
    icone_emoji: "🍛",
    disponivel: true,
  },
];

const TODOS_PRODUTOS_LOJAS_FALLBACK: ProdutoRecord[] = [
  ...PRODUTOS_FALLBACK,
  ...PRODUTOS_OUTRAS_LOJAS_FALLBACK,
];

function localizarLojaFallbackPorSlug(slug?: string | null): EstablishmentRecord {
  if (!slug) return EMPRESA_FALLBACK;
  const limpo = slug.trim().toLowerCase();
  if (limpo === "marmitas-da-dona-lia" || limpo === "marmitas-dona-lia") {
    return LOJAS_FALLBACK_CARDAPIO[2];
  }
  return (
    LOJAS_FALLBACK_CARDAPIO.find(
      (l) => l.slug === limpo || l.codigo_conexao.toLowerCase() === limpo,
    ) ?? EMPRESA_FALLBACK
  );
}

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
    codigo_conexao: String(raw.codigo_conexao || ""),
  };
}

export async function listarLojasPublicas(): Promise<EstablishmentRecord[]> {
  if (!isSupabaseConfigured) return LOJAS_FALLBACK_CARDAPIO;

  const { data, error } = await supabase
    .from("establishments")
    .select(COLUNAS_ESTABELECIMENTO_PUBLICO)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []).map((loja) =>
    normalizarEstabelecimento(loja as Record<string, unknown>),
  );
}

export interface LojaResolvidaPorCodigo {
  nome: string;
  slug: string;
  ativo: boolean;
}

function isLojaResolvidaPorCodigo(value: unknown): value is LojaResolvidaPorCodigo {
  if (typeof value !== "object" || value === null) return false;
  return (
    "nome" in value &&
    typeof value.nome === "string" &&
    "slug" in value &&
    typeof value.slug === "string" &&
    "ativo" in value &&
    typeof value.ativo === "boolean"
  );
}

/** Resolve um código sem expor codigo_conexao nas consultas públicas da tabela. */
export async function resolverLojaPorCodigo(
  codigo: string,
): Promise<LojaResolvidaPorCodigo | null> {
  const codigoNormalizado = codigo.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,10}$/.test(codigoNormalizado)) return null;

  if (!isSupabaseConfigured) {
    const lojaDemo = LOJAS_FALLBACK_CARDAPIO.find(
      (loja) => loja.codigo_conexao.toUpperCase() === codigoNormalizado,
    );
    return lojaDemo
      ? { nome: lojaDemo.nome, slug: lojaDemo.slug, ativo: lojaDemo.ativo }
      : null;
  }

  const { data, error } = await supabase.rpc(
    "resolver_estabelecimento_por_codigo",
    { p_codigo: codigoNormalizado },
  );
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") {
      throw new Error(
        "A consulta por código ainda não está habilitada no banco. Execute a migration 0011.",
      );
    }
    throw new Error(
      error.message || "Não foi possível consultar a loja pelo código.",
    );
  }
  if (!Array.isArray(data)) {
    throw new Error("O Supabase retornou uma resposta inválida para o código.");
  }

  const estabelecimento: unknown = data[0];
  if (estabelecimento === undefined) return null;
  if (!isLojaResolvidaPorCodigo(estabelecimento)) {
    throw new Error("O Supabase retornou dados inválidos para o estabelecimento.");
  }

  return estabelecimento;
}

/** Busca o estabelecimento pelo slug informado (ex.: ?loja=forno-da-vila) ou a loja principal ativa. */
export async function obterLojaDoCardapio(slug?: string | null): Promise<EstablishmentRecord> {
  if (!isSupabaseConfigured) return localizarLojaFallbackPorSlug(slug);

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
  return data ? normalizarEstabelecimento(data) : localizarLojaFallbackPorSlug(slug);
}

/** Busca um estabelecimento específico por UUID (usado no carrinho e avisos de conflito de loja). */
export async function obterLojaPorId(lojaId?: string | null): Promise<EstablishmentRecord> {
  if (!isSupabaseConfigured || !lojaId) {
    return LOJAS_FALLBACK_CARDAPIO.find((l) => l.id === lojaId) ?? EMPRESA_FALLBACK;
  }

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
  if (!isSupabaseConfigured) {
    return CATEGORIAS_FALLBACK.filter((cat) => cat.establishment_id === lojaId);
  }

  const { data, error } = await supabase
    .from("categories")
    .select("id, establishment_id, nome")
    .eq("establishment_id", lojaId);

  if (error) throw error;
  return (data ?? []) as CategoriaRecord[];
}

/** Lista os produtos cadastrados no estabelecimento informado. */
export async function listarProdutosDaLoja(lojaId: string): Promise<ProdutoRecord[]> {
  if (!isSupabaseConfigured) {
    return TODOS_PRODUTOS_LOJAS_FALLBACK.filter((p) => p.establishment_id === lojaId);
  }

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
