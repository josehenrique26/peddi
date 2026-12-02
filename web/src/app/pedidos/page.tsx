"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { OrderCardCliente } from "@/components/OrderCardCliente";
import { usePedidosCliente } from "@/hooks/usePedidosCliente";
import { ESTADOS_EM_ANDAMENTO_CLIENTE } from "@/services/pedidos";

type FiltroAba = "todos" | "andamento" | "anteriores";

// Rota: /pedidos — Histórico e acompanhamento dos pedidos realizados pelo cliente
export default function MeusPedidosPage() {
  const { data: pedidos = [], isLoading, error, refetch } = usePedidosCliente();
  const [aba, setAba] = useState<FiltroAba>("todos");

  const { emAndamento, anteriores } = useMemo(() => {
    const ativos = pedidos.filter((p) => ESTADOS_EM_ANDAMENTO_CLIENTE.has(p.status));
    const concluidos = pedidos.filter((p) => !ESTADOS_EM_ANDAMENTO_CLIENTE.has(p.status));
    return { emAndamento: ativos, anteriores: concluidos };
  }, [pedidos]);

  const listaExibida =
    aba === "andamento"
      ? emAndamento
      : aba === "anteriores"
        ? anteriores
        : pedidos;

  return (
    <div className="container" style={{ maxWidth: 780, paddingBottom: 48 }}>
      <div className="row between" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>
            Meus Pedidos
          </h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            Acompanhe o preparo e a entrega dos seus pedidos em tempo real
          </p>
        </div>

        <Link href="/cardapio" className="btn btn-primary btn-sm">
          <Icon name="book" size={15} /> Ver cardápio
        </Link>
      </div>

      {/* Abas horizontais de filtragem por situação */}
      {pedidos.length > 0 && (
        <div
          className="chips"
          role="group"
          aria-label="Filtrar pedidos por situação"
          style={{ marginBottom: 16 }}
        >
          <button
            type="button"
            className="chip"
            aria-pressed={aba === "todos"}
            onClick={() => setAba("todos")}
          >
            <span>Todos</span>
            <span className="n">{pedidos.length}</span>
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={aba === "andamento"}
            onClick={() => setAba("andamento")}
          >
            <span>Em andamento</span>
            <span className="n">{emAndamento.length}</span>
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={aba === "anteriores"}
            onClick={() => setAba("anteriores")}
          >
            <span>Anteriores</span>
            <span className="n">{anteriores.length}</span>
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="panel center muted" style={{ padding: "48px 20px" }}>
          Carregando seus pedidos...
        </div>
      ) : error ? (
        <EmptyState
          icone="alert"
          titulo="Não foi possível carregar seus pedidos"
          descricao="Verifique sua conexão e tente novamente."
          acao={
            <button type="button" className="btn btn-primary" onClick={() => refetch()}>
              <Icon name="refresh" size={16} /> Tentar novamente
            </button>
          }
        />
      ) : pedidos.length === 0 ? (
        <EmptyState
          icone="receipt"
          titulo="Você ainda não fez nenhum pedido"
          descricao="Escolha seus itens favoritos no cardápio e acompanhe cada etapa por aqui."
          acao={
            <Link href="/cardapio" className="btn btn-primary">
              <Icon name="book" size={16} /> Ir para o cardápio
            </Link>
          }
        />
      ) : listaExibida.length === 0 ? (
        <EmptyState
          icone="receipt"
          titulo={
            aba === "andamento"
              ? "Nenhum pedido em andamento"
              : "Nenhum pedido finalizado ainda"
          }
          descricao="Altere o filtro acima para visualizar seus demais pedidos."
          acao={
            <button type="button" className="btn btn-ghost" onClick={() => setAba("todos")}>
              Mostrar todos os pedidos
            </button>
          }
        />
      ) : (
        <div className="stack">
          {listaExibida.map((pedido) => (
            <OrderCardCliente key={pedido.id} pedido={pedido} />
          ))}
        </div>
      )}
    </div>
  );
}
