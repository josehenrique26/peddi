// Serviço de cadastro e gerenciamento dos entregadores da empresa no Supabase.
import { apenasDigitos } from "@/lib/format";
import { entregadorSchema, type EntregadorFormData } from "@/lib/schemas";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export interface EntregadorRecord {
  id: string;
  establishment_id: string;
  nome: string;
  telefone: string;
  ativo: boolean;
  profile_id: string | null;
  created_at: string;
}

function mensagemErroBanco(error: { code?: string; message?: string } | null): string {
  if (!error) return "Não foi possível concluir a operação.";
  if (["42501", "22023", "23505", "23514"].includes(error.code || "")) {
    return error.message || "Não foi possível concluir a operação.";
  }
  return "Não foi possível concluir a operação. Tente novamente.";
}

async function obterEstabelecimentoDoDono(): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const { data: estabelecimento, error } = await supabase
    .from("establishments")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (!estabelecimento) {
    throw new Error("Estabelecimento não encontrado ou sem permissão.");
  }

  return estabelecimento.id;
}

export async function listarEntregadores(): Promise<EntregadorRecord[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from("couriers")
    .select("id, establishment_id, nome, telefone, ativo, profile_id, created_at")
    .order("created_at", { ascending: false });

  if (error) throw new Error(mensagemErroBanco(error));
  return (data ?? []) as EntregadorRecord[];
}

export async function cadastrarEntregador(
  dados: EntregadorFormData,
): Promise<EntregadorRecord> {
  const validados = entregadorSchema.parse(dados);
  if (!isSupabaseConfigured) {
    throw new Error("Configure o Supabase para cadastrar entregadores.");
  }

  const establishmentId = await obterEstabelecimentoDoDono();
  const telefone = apenasDigitos(validados.telefone);
  const { data, error } = await supabase.rpc("cadastrar_entregador", {
    p_establishment_id: establishmentId,
    p_nome: validados.nome,
    p_telefone: telefone,
  });

  if (error) throw new Error(mensagemErroBanco(error));
  return data as EntregadorRecord;
}

export async function definirEntregadorAtivo(
  courierId: string,
  ativo: boolean,
): Promise<EntregadorRecord> {
  if (!isSupabaseConfigured) {
    throw new Error("Configure o Supabase para alterar entregadores.");
  }

  const { data, error } = await supabase.rpc("definir_entregador_ativo", {
    p_courier_id: courierId,
    p_ativo: ativo,
  });

  if (error) throw new Error(mensagemErroBanco(error));
  return data as EntregadorRecord;
}
