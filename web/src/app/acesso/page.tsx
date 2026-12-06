"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthGate } from "@/components/AuthGate";
import { normalizarPerfil } from "@/lib/auth";

function AcessoRestritoContent() {
  const searchParams = useSearchParams();
  const perfilExigido = normalizarPerfil(searchParams.get("perfil"));
  const next = searchParams.get("next");
  const roleAtual = searchParams.get("atual");
  const nomeAtual = searchParams.get("nome");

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

// Rota interna (/acesso) usada pelo Middleware para exibir os avisos de login necessário e restrição por perfil
export default function AcessoRestritoPage() {
  return (
    <Suspense fallback={<div className="container gate">Verificando acesso...</div>}>
      <AcessoRestritoContent />
    </Suspense>
  );
}
