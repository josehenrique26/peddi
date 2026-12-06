"use client";

import { Suspense, useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import {
  EMPRESA_FALLBACK,
  EMPRESA_VAZIA,
  isSupabaseConfigured,
  obterEmpresaAtual,
  supabase,
} from "@/lib/supabase";
import {
  PEDIDOS_FALLBACK,
  type OrderHistoryRecord,
  type OrderItemRecord,
  type OrderRecord,
} from "@/lib/demo-orders";
import {
  brl,
  codigoPedidoCurto,
  dataCurta,
  hora,
  paraTimestamp,
  plural,
  quando,
} from "@/lib/format";
import { ESTADOS_PEDIDO, PAGAMENTOS_ROTULO } from "@/lib/reports";
import { BadgeStatus } from "@/components/BadgeStatus";
import { Icon } from "@/components/Icon";
import { useAdminShell } from "@/components/AdminShellContext";

const COLUNAS = [
  { chave: "recebido", rotulo: "Recebidos", icone: "inbox" },
  { chave: "em_preparo", rotulo: "Em preparo", icone: "clock" },
  { chave: "pronto", rotulo: "Prontos", icone: "checkc" },
  { chave: "saiu_para_entrega", rotulo: "Em entrega", icone: "bike" },
] as const;

const ENCERRADOS = ["entregue", "rejeitado", "cancelado", "nao_concluido", "bloqueado"];

const ACAO_PRINCIPAL: Record<string, { texto: string; proximo: string }> = {
  recebido: { texto: "Iniciar preparo", proximo: "em_preparo" },
  em_preparo: { texto: "Marcar como pronto", proximo: "pronto" },
};

const DICA: Record<string, string> = {
  pronto: "Aguardando o entregador",
  saiu_para_entrega: "Com o entregador",
};

const LIMITE_MIN: Record<string, number> = {
  recebido: 10,
  em_preparo: 40,
  pronto: 15,
};

const JANELA_ENCERRADOS_MS = 24 * 60 * 60 * 1000;

function timestampUltimaEtapa(pedido: OrderRecord): number {
  const hist = pedido.order_history || [];
  if (hist.length > 0) {
    const ordenado = [...hist].sort(
      (a, b) => paraTimestamp(a.alterado_em) - paraTimestamp(b.alterado_em)
    );
    return paraTimestamp(ordenado[ordenado.length - 1].alterado_em);
  }
  return paraTimestamp(pedido.created_at);
}

function resumoDosItens(pedido: OrderRecord): string {
  const itens = pedido.order_items || [];
  if (itens.length === 0) return "Itens do pedido";
  return itens
    .map((it) => `${it.quantidade}× ${it.nome_produto || it.products?.nome || "Produto"}`)
    .join(", ");
}

function enderecoCompleto(pedido: OrderRecord): string {
  const partes = [pedido.endereco, pedido.bairro];
  if (pedido.complemento) partes.push(pedido.complemento);
  return partes.filter(Boolean).join(" — ");
}

function KanbanPedidosContent() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pedidoParam = searchParams.get("pedido");
  const { abrirMenuMovel } = useAdminShell();

  const [busca, setBusca] = useState("");
  const [pedidoDetalheId, setPedidoDetalheId] = useState<string | null>(null);
  const [pedidoParaRejeitar, setPedidoParaRejeitar] = useState<OrderRecord | null>(null);
  const [motivoRejeicao, setMotivoRejeicao] = useState("");
  const [erroMotivo, setErroMotivo] = useState("");
  const [toast, setToast] = useState<{ texto: string; tipo: "ok" | "err" | "info" } | null>(null);
  const [pedidosLocais, setPedidosLocais] = useState<OrderRecord[]>(PEDIDOS_FALLBACK);

  function avisar(texto: string, tipo: "ok" | "err" | "info" = "ok") {
    setToast({ texto, tipo });
    setTimeout(() => {
      setToast((atual) => (atual?.texto === texto ? null : atual));
    }, 3600);
  }

  const { data: empresa = isSupabaseConfigured ? EMPRESA_VAZIA : EMPRESA_FALLBACK } = useQuery({
    queryKey: ["empresa-atual"],
    queryFn: obterEmpresaAtual,
  });

  const { data: pedidos = [], isLoading } = useQuery<OrderRecord[]>({
    queryKey: ["admin-pedidos", empresa.id],
    enabled: !isSupabaseConfigured || Boolean(empresa.id),
    queryFn: async () => {
      if (!isSupabaseConfigured) return pedidosLocais;
      if (!empresa.id) return [];

      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*, products(nome, preco)), order_history(*)")
        .eq("establishment_id", empresa.id)
        .order("created_at", { ascending: false });

      if (error) {
        // Fallback caso a tabela order_history ainda não tenha sido criada no banco remoto
        const { data: basico, error: erroBasico } = await supabase
          .from("orders")
          .select("*, order_items(*, products(nome, preco))")
          .eq("establishment_id", empresa.id)
          .order("created_at", { ascending: false });
        if (erroBasico) return [];
        return (basico as OrderRecord[]) || [];
      }

      return (data as OrderRecord[]) || [];
    },
    refetchInterval: 4000,
  });

  // Assinatura Realtime no Supabase para atualizar o Kanban imediatamente
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel("kanban-orders-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["admin-pedidos"] });
          queryClient.invalidateQueries({ queryKey: ["admin-pedidos-novos-count"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-pedidos"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  // Se a URL trouxer ?pedido=PED-1011 (vindo do Dashboard), abre o modal de detalhes
  useEffect(() => {
    if (!pedidoParam || !pedidos.length) return;
    const encontrado = pedidos.find(
      (p) =>
        p.id === pedidoParam ||
        codigoPedidoCurto(p).toLowerCase() === pedidoParam.toLowerCase()
    );
    if (encontrado) {
      setPedidoDetalheId(encontrado.id);
    }
  }, [pedidoParam, pedidos]);

  const mudarStatusMutation = useMutation({
    mutationFn: async ({
      pedido,
      novoStatus,
      motivo,
    }: {
      pedido: OrderRecord;
      novoStatus: string;
      motivo?: string;
    }) => {
      if (!isSupabaseConfigured) {
        const agora = new Date().toISOString();
        setPedidosLocais((atuais) =>
          atuais.map((p) => {
            if (p.id !== pedido.id) return p;
            const novoEvento: OrderHistoryRecord = {
              id: `h_${Date.now()}`,
              order_id: p.id,
              de_status: p.status,
              para_status: novoStatus,
              autor_rotulo: "Estabelecimento",
              nota: motivo || null,
              alterado_em: agora,
            };
            return {
              ...p,
              status: novoStatus,
              motivo_falha: motivo || p.motivo_falha,
              order_history: [...(p.order_history || []), novoEvento],
            };
          })
        );
        return { pedido, novoStatus };
      }

      const payload: Record<string, any> = { status: novoStatus };
      if (motivo) payload.motivo_falha = motivo;

      const { error } = await supabase
        .from("orders")
        .update(payload)
        .eq("id", pedido.id);

      // Caso o banco remoto tenha enum sem 'rejeitado', usa 'cancelado' mantendo o motivo_falha
      if (error && novoStatus === "rejeitado") {
        const { error: errFallback } = await supabase
          .from("orders")
          .update({ status: "cancelado", motivo_falha: motivo })
          .eq("id", pedido.id);
        if (errFallback) throw errFallback;
        return { pedido, novoStatus: "cancelado" };
      }

      if (error) throw error;
      return { pedido, novoStatus };
    },
    onSuccess: ({ pedido, novoStatus }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-pedidos"] });
      queryClient.invalidateQueries({ queryKey: ["admin-pedidos-novos-count"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-pedidos"] });
      const rotulo = ESTADOS_PEDIDO[novoStatus]?.rotulo || novoStatus;
      avisar(`Pedido ${codigoPedidoCurto(pedido)} movido para "${rotulo}".`);
    },
    onError: (err: any) => {
      avisar(err?.message || "Erro ao atualizar status do pedido.", "err");
    },
  });

  const termo = busca.trim().toLowerCase();
  const filtrados = pedidos.filter((p) => {
    if (!termo) return true;
    const cod = codigoPedidoCurto(p).toLowerCase();
    return (
      cod.includes(termo) ||
      p.id.toLowerCase().includes(termo) ||
      (p.nome_cliente || "").toLowerCase().includes(termo)
    );
  });

  const chavesAtivas = COLUNAS.map((c) => c.chave as string);
  const emAndamento = filtrados.filter((p) =>
    chavesAtivas.includes(p.status === "em_entrega" ? "saiu_para_entrega" : p.status)
  ).length;

  const limite24h = Date.now() - JANELA_ENCERRADOS_MS;
  const encerrados = filtrados
    .filter((p) => ENCERRADOS.includes(p.status) && timestampUltimaEtapa(p) >= limite24h)
    .sort((a, b) => timestampUltimaEtapa(b) - timestampUltimaEtapa(a));

  const pedidoDetalhe = pedidos.find((p) => p.id === pedidoDetalheId) || null;

  function fecharDetalhes() {
    setPedidoDetalheId(null);
    if (pedidoParam) {
      router.replace("/admin/pedidos");
    }
  }

  function confirmarRejeicao(e: React.FormEvent) {
    e.preventDefault();
    if (!pedidoParaRejeitar) return;
    if (motivoRejeicao.trim().length < 5) {
      setErroMotivo("Informe o motivo da recusa (mínimo de 5 caracteres).");
      return;
    }
    mudarStatusMutation.mutate({
      pedido: pedidoParaRejeitar,
      novoStatus: "rejeitado",
      motivo: motivoRejeicao.trim(),
    });
    setPedidoParaRejeitar(null);
    setMotivoRejeicao("");
    setErroMotivo("");
  }

  function renderCartao(pedido: OrderRecord) {
    const statusNorm =
      pedido.status === "em_entrega" ? "saiu_para_entrega" : pedido.status;
    const isEncerrado = ENCERRADOS.includes(statusNorm);
    const tsEtapa = timestampUltimaEtapa(pedido);
    const minutosNaEtapa = (Date.now() - tsEtapa) / 60000;
    const limiteMin = LIMITE_MIN[statusNorm];
    const atrasado = !isEncerrado && limiteMin !== undefined && minutosNaEtapa > limiteMin;
    const acao = ACAO_PRINCIPAL[statusNorm];
    const dica = DICA[statusNorm];
    const cod = codigoPedidoCurto(pedido);

    return (
      <article
        key={pedido.id}
        className="kcard"
        aria-label={`Pedido ${cod}`}
      >
        <div className="kcard-top">
          <button
            type="button"
            className="oid"
            onClick={() => setPedidoDetalheId(pedido.id)}
          >
            {cod}
          </button>
          {isEncerrado ? <BadgeStatus status={statusNorm} /> : null}
        </div>

        <div className="muted small">
          {pedido.nome_cliente} · feito {quando(pedido.created_at)}
        </div>

        <p className="kcard-itens">{resumoDosItens(pedido)}</p>

        <div className="kcard-meio">
          <span className="strong">{brl(pedido.total)}</span>
          {isEncerrado ? (
            <span className="muted small">{quando(tsEtapa)}</span>
          ) : (
            <span className={atrasado ? "small late" : "muted small"}>
              {atrasado ? "Atrasado · " : ""}na etapa: {quando(tsEtapa)}
            </span>
          )}
        </div>

        {pedido.motivo_falha && isEncerrado && statusNorm !== "entregue" ? (
          <p className="small muted">Motivo: {pedido.motivo_falha}</p>
        ) : null}

        {acao || statusNorm === "recebido" || dica ? (
          <div className="kcard-acoes">
            {acao ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={mudarStatusMutation.isPending}
                onClick={() =>
                  mudarStatusMutation.mutate({
                    pedido,
                    novoStatus: acao.proximo,
                  })
                }
              >
                {acao.texto}
              </button>
            ) : null}

            {statusNorm === "recebido" ? (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={mudarStatusMutation.isPending}
                onClick={() => {
                  setPedidoParaRejeitar(pedido);
                  setMotivoRejeicao("");
                  setErroMotivo("");
                }}
              >
                Rejeitar
              </button>
            ) : null}

            {dica ? <span className="muted small">{dica}</span> : null}
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <>
      {toast ? (
        <div className="toasts" role="status" aria-live="polite">
          <div className={`toast ${toast.tipo === "ok" ? "" : toast.tipo}`.trim()}>
            <Icon name={toast.tipo === "err" ? "alert" : "check"} size={18} />
            <span>{toast.texto}</span>
          </div>
        </div>
      ) : null}

      <div className="adm-top">
        <button
          className="icon-btn burger"
          id="abrir-menu"
          type="button"
          aria-label="Abrir menu"
          onClick={abrirMenuMovel}
        >
          <Icon name="menu" size={20} />
        </button>
        <h1 className="grow">Pedidos</h1>
        <span className="muted small" id="resumo">
          {emAndamento} {plural(emAndamento, "pedido", "pedidos")} em andamento
        </span>
      </div>

      {/* Barra de busca */}
      <div className="kbar">
        <label className="sr" htmlFor="busca">
          Buscar pedido
        </label>
        <input
          className="busca"
          id="busca"
          type="search"
          placeholder="Buscar por número ou cliente"
          autoComplete="off"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="panel muted">Carregando quadro de pedidos...</div>
      ) : (
        <>
          {/* Quadro Kanban: 4 colunas ativas */}
          <section className="kanban" aria-label="Quadro de pedidos">
            {COLUNAS.map((col) => {
              const daColuna = filtrados
                .filter((p) => {
                  const st =
                    p.status === "em_entrega" ? "saiu_para_entrega" : p.status;
                  return st === col.chave;
                })
                .sort((a, b) => timestampUltimaEtapa(a) - timestampUltimaEtapa(b));

              return (
                <section
                  key={col.chave}
                  className="kcol"
                  data-estado={col.chave}
                  aria-labelledby={`h-${col.chave}`}
                >
                  <header className="kcol-hd">
                    <h2 id={`h-${col.chave}`}>
                      <Icon name={col.icone} size={17} /> {col.rotulo}
                    </h2>
                    <span className="kcol-n">{daColuna.length}</span>
                  </header>

                  <div className="kcol-lista">
                    {daColuna.length === 0 ? (
                      <p className="kcol-vazio muted small">Nenhum pedido</p>
                    ) : (
                      daColuna.map(renderCartao)
                    )}
                  </div>
                </section>
              );
            })}
          </section>

          {/* Pedidos encerrados nas últimas 24 horas */}
          <section className="panel" aria-labelledby="h-encerrados">
            <div className="panel-hd">
              <h3 id="h-encerrados">Encerrados nas últimas 24 horas</h3>
              <span className="kcol-n">{encerrados.length}</span>
            </div>
            <div className="enc-lista">
              {encerrados.length === 0 ? (
                <p className="kcol-vazio muted small">
                  Nenhum pedido encerrado nas últimas 24 horas
                </p>
              ) : (
                encerrados.map(renderCartao)
              )}
            </div>
          </section>
        </>
      )}

      {/* Modal de Rejeição de Pedido com Motivo */}
      {pedidoParaRejeitar ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-box">
            <form onSubmit={confirmarRejeicao}>
              <div className="m-hd">
                <h2>Rejeitar o pedido {codigoPedidoCurto(pedidoParaRejeitar)}?</h2>
              </div>
              <div className="m-bd stack">
                <p className="muted small">
                  O cliente será avisado e verá o motivo informado abaixo.
                </p>
                <div className="field">
                  <label htmlFor="motivo-rejeicao">
                    Motivo da recusa<span className="req" aria-hidden="true"> *</span>
                  </label>
                  <textarea
                    id="motivo-rejeicao"
                    placeholder="Ex.: Ingrediente em falta hoje."
                    value={motivoRejeicao}
                    onChange={(e) => setMotivoRejeicao(e.target.value)}
                    aria-invalid={Boolean(erroMotivo)}
                    autoFocus
                  />
                  {erroMotivo ? (
                    <p className="err" role="alert">
                      {erroMotivo}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="m-ft">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setPedidoParaRejeitar(null)}
                >
                  Voltar
                </button>
                <button type="submit" className="btn btn-danger-solid">
                  Rejeitar pedido
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal de Detalhes do Pedido (idêntico ao <dialog id="detalhes"> do Vanilla) */}
      {pedidoDetalhe ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="det-titulo"
          onClick={(e) => {
            if (e.target === e.currentTarget) fecharDetalhes();
          }}
        >
          <div className="modal-box">
            <div className="m-hd det-hd">
              <h2 id="det-titulo">Pedido {codigoPedidoCurto(pedidoDetalhe)}</h2>
              <BadgeStatus status={pedidoDetalhe.status} />
            </div>

            <div className="m-bd">
              <dl className="det">
                <dt>Cliente</dt>
                <dd>{pedidoDetalhe.nome_cliente}</dd>
                <dt>Telefone</dt>
                <dd>{pedidoDetalhe.telefone}</dd>
                <dt>Endereço</dt>
                <dd>{enderecoCompleto(pedidoDetalhe)}</dd>
                <dt>Pagamento</dt>
                <dd>
                  {PAGAMENTOS_ROTULO[pedidoDetalhe.forma_pagamento] ??
                    pedidoDetalhe.forma_pagamento}
                </dd>
                <dt>Feito em</dt>
                <dd>
                  {dataCurta(pedidoDetalhe.created_at)} às{" "}
                  {hora(pedidoDetalhe.created_at)}
                </dd>
              </dl>

              <h3 className="det-sub">Itens</h3>
              <ul className="det-itens">
                {(pedidoDetalhe.order_items || []).map((item: OrderItemRecord) => {
                  const nomeItem =
                    item.nome_produto || item.products?.nome || "Produto";
                  return (
                    <li key={item.id}>
                      <span>
                        {item.quantidade}× {nomeItem}
                      </span>
                      <span className="muted">
                        {brl(item.quantidade * item.preco_unitario)}
                      </span>
                      {item.observacao ? (
                        <small className="muted det-obs">
                          Obs.: {item.observacao}
                        </small>
                      ) : null}
                    </li>
                  );
                })}
              </ul>

              <dl className="det det-total">
                <dt>Subtotal</dt>
                <dd>
                  {brl(
                    pedidoDetalhe.subtotal ??
                      pedidoDetalhe.total - (pedidoDetalhe.taxa_entrega || 0)
                  )}
                </dd>
                <dt>Taxa de entrega</dt>
                <dd>{brl(pedidoDetalhe.taxa_entrega)}</dd>
                <dt className="strong">Total</dt>
                <dd className="strong">{brl(pedidoDetalhe.total)}</dd>
              </dl>

              {pedidoDetalhe.motivo_falha ? (
                <div>
                  <h3 className="det-sub">Motivo</h3>
                  <p>{pedidoDetalhe.motivo_falha}</p>
                </div>
              ) : null}

              <h3 className="det-sub">Histórico</h3>
              <ol className="hist">
                {(pedidoDetalhe.order_history && pedidoDetalhe.order_history.length > 0
                  ? [...pedidoDetalhe.order_history].sort(
                      (a, b) =>
                        paraTimestamp(a.alterado_em) - paraTimestamp(b.alterado_em)
                    )
                  : [
                      {
                        id: "h_init",
                        order_id: pedidoDetalhe.id,
                        para_status: pedidoDetalhe.status,
                        autor_rotulo: "Cliente",
                        nota: pedidoDetalhe.motivo_falha,
                        alterado_em: pedidoDetalhe.created_at,
                      },
                    ]
                ).map((evento) => (
                  <li key={evento.id}>
                    <BadgeStatus status={evento.para_status} />
                    <span className="muted small">
                      {dataCurta(evento.alterado_em)} {hora(evento.alterado_em)} ·{" "}
                      {evento.autor_rotulo || "Sistema"}
                    </span>
                    {evento.nota ? (
                      <small className="hist-nota">{evento.nota}</small>
                    ) : null}
                  </li>
                ))}
              </ol>
            </div>

            <div className="m-ft">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={fecharDetalhes}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

// Rota: /admin/pedidos — Quadro Kanban para a cozinha e equipe da loja
export default function AdminPedidosPage() {
  return (
    <Suspense fallback={<div className="panel muted">Carregando pedidos...</div>}>
      <KanbanPedidosContent />
    </Suspense>
  );
}
