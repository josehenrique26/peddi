import { AuthGate } from "@/components/AuthGate";
import {
  normalizarPerfil,
  perfilDaRota,
} from "@/lib/auth";

interface AcessoRestritoPageProps {
  searchParams: {
    perfil?: string;
    next?: string;
    atual?: string;
    nome?: string;
  };
}

export default function AcessoRestritoPage({
  searchParams,
}: AcessoRestritoPageProps) {
  const next = searchParams.next;
  const perfilDoAviso = searchParams.perfil;
  const perfilExigido =
    typeof perfilDoAviso === "string"
      ? normalizarPerfil(perfilDoAviso)
      : (next ? perfilDaRota(next) : null) ?? "cliente";
  const roleAtual = searchParams.atual;
  const nomeAtual = searchParams.nome;

  const usuarioInicial =
    roleAtual && nomeAtual
      ? {
          nome: nomeAtual,
          role: normalizarPerfil(roleAtual),
        }
      : null;

  return (
    <AuthGate
      perfilExigido={perfilExigido}
      redirectTo={next}
      usuarioInicial={usuarioInicial}
    />
  );
}
