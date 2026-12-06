// Serviço de cadastro e gerenciamento dos entregadores da empresa no Supabase.
import { z } from "zod";
import { apenasDigitos } from "@/lib/format";
import { type EntregadorFormData, entregadorSchema } from "@/lib/schemas";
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

export interface EntregaHistoricoRecord {
  id: string;
  codigo_curto: string | null;
  concluida_em: string;
}

export interface HistoricoEntregador {
  total: number;
  entregas: EntregaHistoricoRecord[];
}

interface PedidoEntregueRow {
  id: string;
  codigo_curto: string | null;
  deliveries: { entregador_id: string };
  created_at: string;
  order_history: { alterado_em: string; para_status: string }[] | null;
}

function mensagemErroBanco(
  error: { code?: string; message?: string } | null,
): string {
  if (!error) return "Não foi possível concluir a operação.";
  if (["42501", "22023", "23505", "23514"].includes(error.code || "")) {
    return error.message || "Não foi possível concluir a operação.";
  }
  return "Não foi possível concluir a operação. Tente novamente.";
}

function temId(value: unknown): value is { id: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string"
  );
}

async function obterEstabelecimentoDoDono(): Promise<string> {
  const { data: estabelecimento, error } = await supabase
    .rpc("obter_estabelecimento_do_dono")
    .maybeSingle();

  if (error) throw error;
  if (!temId(estabelecimento)) {
    throw new Error("Estabelecimento não encontrado para esta conta.");
  }

  return estabelecimento.id;
}

export async function listarEntregadores(
  establishmentId: string,
): Promise<EntregadorRecord[]> {
  if (!isSupabaseConfigured) {
    throw new Error("Configure o Supabase para consultar os entregadores.");
  }
  if (!z.string().uuid().safeParse(establishmentId).success) {
    throw new Error("Estabelecimento inválido.");
  }
  const { data, error } = await supabase
    .from("couriers")
    .select(
      "id, establishment_id, nome, telefone, ativo, profile_id, created_at",
    )
    .eq("establishment_id", establishmentId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(mensagemErroBanco(error));
  return (data ?? []) as EntregadorRecord[];
}

export async function listarHistoricoEntregador(
  establishmentId: string,
  profileId: string,
): Promise<HistoricoEntregador> {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Configure o Supabase para consultar o histórico de entregas.",
    );
  }

  const { data, error, count } = await supabase
    .from("orders")
    .select(
      "id, codigo_curto, created_at, deliveries!inner(entregador_id), order_history(alterado_em, para_status)",
      { count: "exact" },
    )
    .eq("establishment_id", establishmentId)
    .eq("status", "entregue")
    .eq("deliveries.entregador_id", profileId)
    .order("created_at", { ascending: false })
    .limit(10)
    .returns<PedidoEntregueRow[]>();

  if (error) throw new Error(mensagemErroBanco(error));
  return {
    total: count ?? 0,
    entregas: (data ?? []).map(
      ({ id, codigo_curto, created_at, order_history }) => ({
        id,
        codigo_curto,
        concluida_em:
          order_history?.find((evento) => evento.para_status === "entregue")
            ?.alterado_em ?? created_at,
      }),
    ),
  };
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

export async function vincularEntregador(
  telefone: string,
  codigoConexao: string,
): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Configure o Supabase para vincular a conta do entregador.",
    );
  }

  const { error } = await supabase.rpc("vincular_entregador", {
    p_telefone: apenasDigitos(telefone),
    p_codigo_conexao: codigoConexao.trim().toUpperCase(),
  });

  if (error) throw new Error(mensagemErroBanco(error));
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
