// Serviço de geração e renovação do código de conexão da empresa.
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export async function gerarCodigoConexao(): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error("Configure o Supabase para gerar o código de conexão.");
  }

  const { data, error } = await supabase.rpc("gerar_codigo_conexao");

  if (error) {
    if (error.code === "42501" || error.code === "23505") {
      throw new Error(error.message);
    }
    throw new Error("Não foi possível gerar o código de conexão. Tente novamente.");
  }

  if (typeof data !== "string" || !/^[A-Z0-9]{8}$/.test(data)) {
    throw new Error("O banco retornou um código de conexão inválido.");
  }

  return data;
}
