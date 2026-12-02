"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { contarItens } from "@/lib/carrinho";
import { useCarrinho } from "@/stores/cart-store";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { Icon } from "./Icon";

interface UsuarioAtivo {
  id: string;
  email?: string;
  nome: string;
  role: "cliente" | "empresa" | "entregador";
}

const ROTULO_PERFIL: Record<string, string> = {
  cliente: "Cliente",
  empresa: "Estabelecimento",
  entregador: "Entregador",
};

// Barra superior unificada (estilo .demo do Vanilla) com troca rápida de áreas, carrinho e autenticação Supabase
export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const totalItens = useCarrinho((state) => contarItens(state.itens));
  const [usuario, setUsuario] = useState<UsuarioAtivo | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    async function carregarSessao() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setUsuario(null);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("nome, role")
        .eq("id", user.id)
        .maybeSingle();

      setUsuario({
        id: user.id,
        email: user.email,
        nome: profile?.nome || user.user_metadata?.nome || user.email?.split("@")[0] || "Usuário",
        role: (profile?.role || user.user_metadata?.role || "cliente") as UsuarioAtivo["role"],
      });
    }

    carregarSessao();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      carregarSessao();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    setUsuario(null);
    router.push("/login");
    router.refresh();
  }

  const isAreaCliente =
    pathname.startsWith("/cardapio") ||
    pathname.startsWith("/carrinho") ||
    pathname.startsWith("/pedidos");
  const isAreaEmpresa = pathname.startsWith("/admin");
  const isAreaEntregador = pathname.startsWith("/entregador");

  return (
    <header
      className="demo"
      role="region"
      aria-label="Navegação principal e sessão"
    >
      <div className="demo-in">
        <Link href="/" className="home">
          <img
            src="/img/logo.svg"
            alt=""
            width={26}
            height={26}
            aria-hidden="true"
          />
          <span>Peddi</span>
        </Link>

        <span className="tag">Visão:</span>
        <nav className="seg" aria-label="Áreas do sistema">
          <Link href="/cardapio">
            <button type="button" aria-pressed={isAreaCliente}>
              <Icon name="bag" size={15} /> Cliente
            </button>
          </Link>
          <Link href="/admin/dashboard">
            <button type="button" aria-pressed={isAreaEmpresa}>
              <Icon name="store" size={15} /> Empresa
            </button>
          </Link>
          <Link href="/entregador/disponiveis">
            <button type="button" aria-pressed={isAreaEntregador}>
              <Icon name="bike" size={15} /> Entregador
            </button>
          </Link>
        </nav>

        <Link href="/pedidos" className="dbtn">
          <Icon name="receipt" size={15} /> Meus Pedidos
        </Link>

        <Link href="/carrinho" className="dbtn">
          <Icon name="cart" size={15} /> Carrinho ({totalItens})
        </Link>

        <span className="grow" />

        {usuario ? (
          <div className="row" style={{ gap: 8 }}>
            <span className="badge b-orange">
              <Icon name="user" size={13} />
              <span>
                {usuario.nome} · {ROTULO_PERFIL[usuario.role] || usuario.role}
              </span>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="dbtn"
              title="Encerrar sessão"
            >
              <Icon name="logout" size={15} /> Sair
            </button>
          </div>
        ) : (
          <div className="row" style={{ gap: 8 }}>
            <Link href="/login" className="dbtn">
              <Icon name="key" size={15} /> Entrar
            </Link>
            <Link
              href="/cadastro"
              className="btn btn-primary btn-sm"
              style={{ minHeight: 34 }}
            >
              Criar conta
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
