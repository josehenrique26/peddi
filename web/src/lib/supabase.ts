import { createBrowserClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

// Conexão com o Supabase usando @supabase/ssr para sincronizar a sessão via cookies com o Middleware do Next.js.
// Caso as variáveis ainda não estejam preenchidas durante o build estático, usa placeholders seguros.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder-project.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder")
);

export const supabase =
  typeof window !== "undefined"
    ? createBrowserClient(supabaseUrl, supabaseAnonKey)
    : createClient(supabaseUrl, supabaseAnonKey);

export interface EstablishmentRecord {
  id: string;
  owner_id?: string | null;
  nome: string;
  tipo_negocio: string;
  endereco: string;
  descricao: string;
  slug: string;
  logo_url?: string | null;
  cor_marca: string;
  icone_marca: string;
  taxa_entrega: number;
  ativo: boolean;
  codigo_conexao: string;
}

export const EMPRESA_FALLBACK: EstablishmentRecord = {
  id: "11111111-1111-4111-8111-111111111101",
  owner_id: null,
  nome: "Forno da Vila",
  tipo_negocio: "Pizzaria",
  endereco: "Rua das Oliveiras, 214 — Centro",
  descricao: "Pizzas de massa fermentada por 48 horas, assadas em forno a lenha.",
  slug: "forno-da-vila",
  logo_url: null,
  cor_marca: "#FF6A1A",
  icone_marca: "🍕",
  taxa_entrega: 600,
  ativo: true,
  codigo_conexao: "VILA482",
};

/** Busca o estabelecimento do dono autenticado ou a loja vinculada ao perfil, sem fallback global. */
export async function obterEmpresaAtual(): Promise<EstablishmentRecord> {
  if (!isSupabaseConfigured) return EMPRESA_FALLBACK;

  const {
    data: { user },
    error: erroSessao,
  } = await supabase.auth.getUser();

  if (erroSessao) throw erroSessao;
  if (!user) throw new Error("Entre na sua conta para acessar o estabelecimento.");

  const { data: propria, error: erroEstabelecimento } = await supabase
    .rpc("obter_estabelecimento_do_dono")
    .maybeSingle();

  if (erroEstabelecimento) throw erroEstabelecimento;
  if (propria) return normalizarEmpresa(propria);

  const { data: perfil, error: erroPerfil } = await supabase
    .from("profiles")
    .select("establishment_id")
    .eq("id", user.id)
    .maybeSingle();

  if (erroPerfil) throw erroPerfil;

  if (perfil?.establishment_id) {
    const { data: vinculada, error: erroVinculo } = await supabase
      .from("establishments")
      .select(
        "id, nome, tipo_negocio, endereco, descricao, slug, logo_url, cor_marca, icone_marca, taxa_entrega, ativo",
      )
      .eq("id", perfil.establishment_id)
      .maybeSingle();

    if (erroVinculo) throw erroVinculo;
    if (vinculada) return normalizarEmpresa(vinculada);
  }

  throw new Error("Nenhum estabelecimento está vinculado a esta conta.");
}

function normalizarEmpresa(raw: any): EstablishmentRecord {
  return {
    id: raw.id,
    owner_id: raw.owner_id ?? null,
    nome: raw.nome || "Forno da Vila",
    tipo_negocio: raw.tipo_negocio || "Pizzaria",
    endereco: raw.endereco || "Rua das Oliveiras, 214 — Centro",
    descricao: raw.descricao || "",
    slug: raw.slug || "forno-da-vila",
    logo_url: raw.logo_url ?? null,
    cor_marca: raw.cor_marca || "#FF6A1A",
    icone_marca: raw.icone_marca || "🍕",
    taxa_entrega: typeof raw.taxa_entrega === "number" ? raw.taxa_entrega : 600,
    ativo: typeof raw.ativo === "boolean" ? raw.ativo : true,
    codigo_conexao: raw.codigo_conexao || "VILA482",
  };
}
