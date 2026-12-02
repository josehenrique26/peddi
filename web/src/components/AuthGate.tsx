"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  destinoSeguro,
  HOME_DO_PERFIL,
  NOME_DO_PERFIL,
  normalizarPerfil,
  type Perfil,
} from "@/lib/auth";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { Icon } from "./Icon";
import { useToast } from "./ToastProvider";

interface AuthGateProps {
  perfilExigido: Perfil;
  redirectTo?: string | null;
  compacto?: boolean;
  usuarioInicial?: {
    nome: string;
    role: Perfil;
  } | null;
}

/**
 * Aviso de login necessário ou restrição de acesso por perfil.
 * Replica fielmente a função `gate(role, name)` do protótipo HTML:
 * - Visitante sem sessão: "Entre para continuar" + botões "Entrar" e "Criar conta".
 * - Usuário logado em outro perfil: "Esta área é para {perfil}" + botão "Trocar de conta".
 */
export function AuthGate({
  perfilExigido,
  redirectTo,
  compacto = false,
  usuarioInicial = null,
}: AuthGateProps) {
  const router = useRouter();
  const { avisar } = useToast();
  const [usuario, setUsuario] = useState<{ nome: string; role: Perfil } | null>(
    usuarioInicial
  );
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let ativo = true;
    async function verificarSessao() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!ativo) return;

      if (!user) {
        setUsuario(null);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("nome, role")
        .eq("id", user.id)
        .maybeSingle();

      if (!ativo) return;

      const role = normalizarPerfil(profile?.role ?? user.user_metadata?.role);
      const nome =
        profile?.nome ||
        user.user_metadata?.nome ||
        user.email?.split("@")[0] ||
        "usuário";

      setUsuario({ nome, role });
    }

    verificarSessao();
    return () => {
      ativo = false;
    };
  }, []);

  const nomePerfilMinusculo = NOME_DO_PERFIL[perfilExigido].toLowerCase();
  const proximo = destinoSeguro(redirectTo) || HOME_DO_PERFIL[perfilExigido];
  const loginHref = `/login?redirectTo=${encodeURIComponent(proximo)}`;
  const cadastroHref = `/cadastro?role=${encodeURIComponent(
    perfilExigido
  )}&redirectTo=${encodeURIComponent(proximo)}`;

  async function handleTrocarDeConta() {
    try {
      setSaindo(true);
      await supabase.auth.signOut();
      setUsuario(null);
      avisar("Você saiu da conta.", "info");
      router.push(loginHref);
      router.refresh();
    } finally {
      setSaindo(false);
    }
  }

  const conectadoComOutroPerfil =
    usuario !== null && usuario.role !== perfilExigido;

  return (
    <div className={compacto ? "gate" : "container gate"} style={compacto ? { paddingTop: 0, maxWidth: "none" } : undefined}>
      <div className="empty" role="status">
        <div className="ico-wrap" aria-hidden="true">
          <Icon name="user" size={26} />
        </div>

        {conectadoComOutroPerfil ? (
          <>
            <h3>Esta área é para {nomePerfilMinusculo}</h3>
            <p>
              Você está conectado como {usuario.nome}. Entre com uma conta de{" "}
              {nomePerfilMinusculo} para acessar.
            </p>
            <div className="acoes">
              <button
                type="button"
                className="btn btn-primary"
                disabled={saindo}
                onClick={handleTrocarDeConta}
              >
                {saindo ? "Saindo..." : "Trocar de conta"}
              </button>
              <Link
                href={HOME_DO_PERFIL[usuario.role]}
                className="btn btn-ghost"
              >
                Meu painel
              </Link>
            </div>
          </>
        ) : (
          <>
            <h3>Entre para continuar</h3>
            <p>
              Faça login com sua conta de {nomePerfilMinusculo} para acessar esta
              página.
            </p>
            <div className="acoes">
              <Link className="btn btn-primary" href={loginHref}>
                Entrar
              </Link>
              <Link className="btn btn-ghost" href={cadastroHref}>
                Criar conta
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
