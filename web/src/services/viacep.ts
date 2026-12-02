// Serviço de consulta à API pública ViaCEP (https://viacep.com.br), portado de vanilla/src/services/viacep.js.
import { apenasDigitos } from "@/lib/format";

export type ResultadoViaCep =
  | {
      ok: true;
      logradouro: string;
      bairro: string;
      cidade: string;
      uf: string;
    }
  | {
      ok: false;
      erro: string;
    };

interface ViaCepApiResponse {
  erro?: boolean;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
}

/** Consulta os dados de logradouro, bairro, cidade e UF a partir de um CEP de 8 dígitos. */
export async function consultarViaCep(cep: string): Promise<ResultadoViaCep> {
  const digitos = apenasDigitos(cep);
  if (digitos.length !== 8) {
    return { ok: false, erro: "O CEP deve conter 8 números." };
  }

  try {
    const resposta = await fetch(`https://viacep.com.br/ws/${digitos}/json/`);
    if (!resposta.ok) {
      throw new Error("Falha HTTP na consulta ao ViaCEP");
    }

    const dados = (await resposta.json()) as ViaCepApiResponse;
    if (dados.erro) {
      return {
        ok: false,
        erro: "CEP não encontrado. Você pode preencher o endereço manualmente.",
      };
    }

    return {
      ok: true,
      logradouro: dados.logradouro ?? "",
      bairro: dados.bairro ?? "",
      cidade: dados.localidade ?? "",
      uf: dados.uf ?? "",
    };
  } catch {
    return {
      ok: false,
      erro: "Não foi possível consultar o CEP agora. Preencha o endereço manualmente.",
    };
  }
}
