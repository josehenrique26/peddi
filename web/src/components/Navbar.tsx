"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HOME_DO_PERFIL, NOME_DO_PERFIL, normalizarPerfil, type Perfil } from "@/lib/auth";
import { contarItens } from "@/lib/carrinho";
import { useCarrinho } from "@/stores/cart-store";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { Icon } from "./Icon";
import { useToast } from "./ToastProvider";

interface UsuarioAtivo {
  id: string;
  email?: string;
  nome: string;
  role: Perfil;
}

// Barra superior unificada com navegação rápida, estado da sessão Supabase e logout
export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { avisar } = useToast();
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
        nome:
          profile?.nome ||
          user.user_metadata?.nome ||
          user.email?.split("@")[0] ||
          "Usuário",
        role: normalizarPerfil(profile?.role ?? user.user_metadata?.role),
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
  }, [pathname]);

  // Na Home (/), Login e Cadastro, usa o cabeçalho próprio / tela cheia idênticos ao protótipo
  if (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/cadastro"
  ) {
    return null;
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setUsuario(null);
    avisar("Você saiu da conta.", "info");
    router.push("/");
    router.refresh();
  }

  const isAreaCliente =
    pathname.startsWith("/cardapio") ||
    pathname.startsWith("/carrinho") ||
    pathname.startsWith("/checkout") ||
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
          <button
            type="button"
            aria-pressed={isAreaCliente}
            onClick={() => router.push("/area-cliente")}
          >
            <Icon name="bag" size={15} /> Cliente
          </button>
          <button
            type="button"
            aria-pressed={isAreaEmpresa}
            onClick={() => router.push("/admin/dashboard")}
          >
            <Icon name="store" size={15} /> Empresa
          </button>
          <button
            type="button"
            aria-pressed={isAreaEntregador}
            onClick={() => router.push("/entregador/disponiveis")}
          >
            <Icon name="bike" size={15} /> Entregador
          </button>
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
            <Link
              href={
                usuario.role === "cliente"
                  ? "/pedidos"
                  : HOME_DO_PERFIL[usuario.role]
              }
              className="dbtn"
            >
              <Icon
                name={usuario.role === "cliente" ? "receipt" : "grid"}
                size={15}
              />
              <span>
                {usuario.role === "cliente" ? "Meus pedidos" : "Meu painel"}
              </span>
            </Link>
            <span className="badge b-orange">
              <Icon name="user" size={13} />
              <span>
                {usuario.nome} · {NOME_DO_PERFIL[usuario.role]}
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
