"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminShellContext } from "@/components/AdminShellContext";
import {
  isSupabaseConfigured,
  obterEmpresaAtual,
  supabase,
} from "@/lib/supabase";
import { PEDIDOS_FALLBACK } from "@/lib/demo-orders";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";

const NAV_ITEMS = [
  { chave: "dashboard", icone: "grid", rotulo: "Dashboard", destino: "/admin/dashboard" },
  { chave: "pedidos", icone: "receipt", rotulo: "Pedidos", destino: "/admin/pedidos" },
  { chave: "cardapio", icone: "book", rotulo: "Cardápio", destino: "/admin/cardapio" },
  { chave: "entregadores", icone: "bike", rotulo: "Entregadores", destino: "/admin/entregadores" },
  { chave: "config", icone: "sliders", rotulo: "Configurações", destino: "/admin/config" },
] as const;

// Layout das páginas do perfil Empresa (/admin/*) — Replica vanilla/src/components/admin-shell.js
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { avisar } = useToast();
  const [menuAberto, setMenuAberto] = useState(false);

  async function handleLogout() {
    await supabase.auth.signOut();
    avisar("Você saiu da conta.", "info");
    router.push("/");
    router.refresh();
  }

  // Fecha a gaveta móvel ao trocar de rota ou pressionar Escape
  useEffect(() => {
    setMenuAberto(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuAberto(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const {
    data: empresa,
    isLoading: empresaCarregando,
    error: erroEmpresa,
  } = useQuery({
    queryKey: ["empresa-atual"],
    queryFn: obterEmpresaAtual,
  });

  const { data: qtdNovos = 0 } = useQuery({
    queryKey: ["admin-pedidos-novos-count", empresa?.id],
    queryFn: async () => {
      if (!empresa) throw new Error("Estabelecimento não carregado.");
      if (!isSupabaseConfigured) {
        return PEDIDOS_FALLBACK.filter((p) => p.status === "recebido").length;
      }
      const { count, error } = await supabase
        .from("orders")
        .select("*", { count: "exact", head: true })
        .eq("status", "recebido");
      if (error) {
        return PEDIDOS_FALLBACK.filter((p) => p.status === "recebido").length;
      }
      return count ?? 0;
    },
    enabled: Boolean(empresa),
    refetchInterval: 5000,
  });

  if (!empresa) {
    const mensagem = empresaCarregando
      ? "Carregando estabelecimento..."
      : erroEmpresa instanceof Error
        ? erroEmpresa.message
        : "Nenhum estabelecimento disponível para esta conta.";

    return (
      <div className="adm">
        <main className="adm-main">
          <section className="panel" role={empresaCarregando ? "status" : "alert"}>
            <h2>{empresaCarregando ? "Aguarde" : "Não foi possível carregar a empresa"}</h2>
            <p>{mensagem}</p>
          </section>
        </main>
      </div>
    );
  }

  return (
    <AdminShellContext.Provider
      value={{ abrirMenuMovel: () => setMenuAberto(true) }}
    >
      <div className="adm">
        <aside
          className={`side ${menuAberto ? "open" : ""}`.trim()}
          id="menu-lateral"
          aria-label="Navegação do estabelecimento"
        >
          <Link href="/admin/dashboard" className="side-logo logo">
            <img
              src="/img/logo.svg"
              alt=""
              height={30}
              width={30}
              aria-hidden="true"
            />
            <span>Peddi</span>
          </Link>

          <div className="co">
            <div className="strong">
              {empresa.icone_marca} {empresa.nome}
            </div>
            <div className="small co-sub">
              {empresa.tipo_negocio} · código {empresa.codigo_conexao}
            </div>
            <div className="co-badge">
              {empresa.ativo ? (
                <span className="badge b-green">
                  <Icon name="check" size={13} /> Recebendo pedidos
                </span>
              ) : (
                <span className="badge b-red">
                  <Icon name="ban" size={13} /> Empresa inativa
                </span>
              )}
            </div>
          </div>

          <nav>
            {NAV_ITEMS.map((item) => {
              const isAtual = pathname.startsWith(item.destino);
              return (
                <Link
                  key={item.chave}
                  href={item.destino}
                  className="nl"
                  aria-current={isAtual ? "page" : undefined}
                >
                  <Icon name={item.icone} size={19} />
                  <span>{item.rotulo}</span>
                  {item.chave === "pedidos" && qtdNovos > 0 ? (
                    <span className="cnt" aria-label={`${qtdNovos} novos`}>
                      {qtdNovos}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <span className="sp" />

          <Link href={`/cardapio?loja=${empresa.slug}`} className="nl">
            <Icon name="eye" size={19} /> Ver como cliente
          </Link>
          <button type="button" onClick={handleLogout} className="nl">
            <Icon name="logout" size={19} /> Sair
          </button>
        </aside>

        <div
          className={`scrim ${menuAberto ? "on" : ""}`.trim()}
          id="scrim"
          onClick={() => setMenuAberto(false)}
        />

        <div className="adm-main">{children}</div>
      </div>
    </AdminShellContext.Provider>
  );
}
