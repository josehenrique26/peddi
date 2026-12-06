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

export const EMPRESA_VAZIA: EstablishmentRecord = {
  id: "",
  owner_id: null,
  nome: "",
  tipo_negocio: "",
  endereco: "",
  descricao: "",
  slug: "",
  logo_url: null,
  cor_marca: "#FF6A1A",
  icone_marca: "🏪",
  taxa_entrega: 0,
  ativo: true,
  codigo_conexao: "",
};

/**
 * Busca o estabelecimento vinculado ao usuário logado (owner_id ou profiles.establishment_id).
 * Para usuário autenticado sem vínculo, retorna EMPRESA_VAZIA (evita vazar dados do Forno da Vila).
 */
export async function obterEmpresaAtual(): Promise<EstablishmentRecord> {
  if (!isSupabaseConfigured) return EMPRESA_FALLBACK;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: propria } = await supabase
        .from("establishments")
        .select("*")
        .eq("owner_id", user.id)
        .maybeSingle();

      if (propria) return normalizarEmpresa(propria);

      const { data: perfil } = await supabase
        .from("profiles")
        .select("establishment_id")
        .eq("id", user.id)
        .maybeSingle();

      if (perfil?.establishment_id) {
        const { data: vinculada } = await supabase
          .from("establishments")
          .select("*")
          .eq("id", perfil.establishment_id)
          .maybeSingle();
        if (vinculada) return normalizarEmpresa(vinculada);
      }

      return { ...EMPRESA_VAZIA, owner_id: user.id };
    }

    const { data: primeira } = await supabase
      .from("establishments")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (primeira) return normalizarEmpresa(primeira);
  } catch {
    // Fallback silencioso para demonstração local caso o banco ainda não esteja acessível
  }

  return EMPRESA_FALLBACK;
}

function normalizarEmpresa(raw: any): EstablishmentRecord {
  return {
    id: raw.id,
    owner_id: raw.owner_id ?? null,
    nome: raw.nome || "",
    tipo_negocio: raw.tipo_negocio || "",
    endereco: raw.endereco || "",
    descricao: raw.descricao || "",
    slug: raw.slug || "",
    logo_url: raw.logo_url ?? null,
    cor_marca: raw.cor_marca || "#FF6A1A",
    icone_marca: raw.icone_marca || "🏪",
    taxa_entrega: typeof raw.taxa_entrega === "number" ? raw.taxa_entrega : 0,
    ativo: typeof raw.ativo === "boolean" ? raw.ativo : true,
    codigo_conexao: raw.codigo_conexao || "",
  };
}
