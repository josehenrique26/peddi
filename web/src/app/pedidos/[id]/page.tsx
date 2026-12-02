"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BadgeStatus } from "@/components/BadgeStatus";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import {
  BarraEtapasPedido,
  LinhaDoTempoPedido,
} from "@/components/OrderTracker";
import { StatusEntregaBanner } from "@/components/StatusEntregaBanner";
import { useToast } from "@/components/ToastProvider";
import { TotalsBox } from "@/components/TotalsBox";
import { usePedidoDetalhe } from "@/hooks/usePedidoDetalhe";
import { brl, codigoPedidoCurto, quando } from "@/lib/format";
import { PAGAMENTOS_ROTULO } from "@/lib/reports";
import {
  cancelarPedidoCliente,
  formatarEnderecoPedido,
  nomeItemDoPedido,
  podeClienteCancelar,
} from "@/services/pedidos";

const ESTADOS_FORA_DA_BARRA = new Set([
  "cancelado",
  "rejeitado",
  "nao_concluido",
]);

function ConteudoDetalhePedido() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { avisar } = useToast();

  const pedidoId = params?.id ?? "";
  const recemCriado = searchParams.get("novo") === "1";

  const { data: pedido, isLoading, error } = usePedidoDetalhe(pedidoId);

  const [modalCancelarAberto, setModalCancelarAberto] = useState(false);
  const [motivoCancelamento, setMotivoCancelamento] = useState("");

  const cancelarMutation = useMutation({
    mutationFn: () => cancelarPedidoCliente(pedidoId, motivoCancelamento),
    onSuccess: () => {
      setModalCancelarAberto(false);
      setMotivoCancelamento("");
      queryClient.invalidateQueries({ queryKey: ["pedido-detalhe", pedidoId] });
      queryClient.invalidateQueries({ queryKey: ["meus-pedidos"] });
      avisar("Pedido cancelado com sucesso.", "info");
    },
    onError: (err: unknown) => {
      const msg =
        err instanceof Error
          ? err.message
          : "Não foi possível cancelar o pedido.";
      setModalCancelarAberto(false);
      queryClient.invalidateQueries({ queryKey: ["pedido-detalhe", pedidoId] });
      avisar(msg, "err");
    },
  });

  if (isLoading) {
    return (
      <div className="container" style={{ maxWidth: 820 }}>
        <div className="panel center muted" style={{ padding: "48px 20px" }}>
          Carregando detalhes do pedido...
        </div>
      </div>
    );
  }

  if (error || !pedido) {
    return (
      <div className="container narrow">
        <EmptyState
          icone="search"
          titulo="Pedido não encontrado"
          descricao="Este pedido não existe ou pertence a outra conta."
          acao={
            <Link href="/pedidos" className="btn btn-primary">
              <Icon name="receipt" size={16} /> Voltar para meus pedidos
            </Link>
          }
        />
      </div>
    );
  }

  const codigo = codigoPedidoCurto(pedido);
  const nomeLoja = pedido.establishments?.nome || "Estabelecimento";
  const itens = pedido.order_items ?? [];
  const subtotalCalculado =
    typeof pedido.subtotal === "number" && pedido.subtotal > 0
      ? pedido.subtotal
      : Math.max(0, pedido.total - (pedido.taxa_entrega || 0));

  const cancelavel = podeClienteCancelar(pedido.status);
  const bloqueadoParaCancelamento =
    pedido.status === "pronto" ||
    pedido.status === "saiu_para_entrega" ||
    pedido.status === "em_entrega";

  return (
    <div className="container stack" style={{ maxWidth: 820, paddingBottom: 48, gap: 16 }}>
      <div>
        <Link href="/pedidos" className="btn btn-ghost btn-sm">
          <Icon name="back" size={15} /> Meus pedidos
        </Link>
      </div>

      {/* Cabeçalho do pedido */}
      <div className="row between">
        <div>
          <h1 style={{ fontSize: "2rem" }}>{codigo}</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            {nomeLoja} · feito {quando(pedido.created_at)}
          </p>
        </div>
        <BadgeStatus status={pedido.status} />
      </div>

      {recemCriado && pedido.status === "recebido" && (
        <div className="banner bn-ok" role="status">
          <Icon name="checkc" size={20} />
          <div>
            <strong>Pedido enviado para {nomeLoja}!</strong> Esta página atualiza sozinha
            conforme o preparo e a entrega avançam.
          </div>
        </div>
      )}

      <StatusEntregaBanner pedido={pedido} />

      {/* Barra de progresso das 5 etapas */}
      {!ESTADOS_FORA_DA_BARRA.has(pedido.status) && (
        <section className="panel" aria-label="Etapas do pedido">
          <BarraEtapasPedido
            status={pedido.status}
            historico={pedido.order_history}
          />
        </section>
      )}

      {/* Itens comprados e resumo financeiro */}
      <section className="panel" aria-labelledby="titulo-itens-pedido">
        <h2 id="titulo-itens-pedido" style={{ fontSize: "1.15rem", marginBottom: 12 }}>
          Itens do pedido
        </h2>

        {itens.length > 0 ? (
          <div style={{ overflowX: "auto", marginBottom: 14 }}>
            <table className="tbl tbl-resp">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="right">Qtd.</th>
                  <th className="right">Unitário</th>
                  <th className="right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Item">
                      <span className="strong">{nomeItemDoPedido(item)}</span>
                      {item.observacao && (
                        <div className="muted small">Obs.: {item.observacao}</div>
                      )}
                    </td>
                    <td className="right" data-label="Qtd.">
                      {item.quantidade}
                    </td>
                    <td className="right" data-label="Unitário">
                      {brl(item.preco_unitario)}
                    </td>
                    <td className="right strong" data-label="Subtotal">
                      {brl(item.preco_unitario * item.quantidade)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted small" style={{ marginBottom: 12 }}>
            Itens registrados no valor total abaixo.
          </p>
        )}

        <TotalsBox
          subtotal={subtotalCalculado}
          taxaEntrega={pedido.taxa_entrega || 0}
        />
      </section>

      {/* Dados de entrega e histórico cronológico lado a lado no desktop */}
      <div className="two-col">
        <section className="panel" aria-labelledby="titulo-entrega-pedido">
          <h2 id="titulo-entrega-pedido" style={{ fontSize: "1.15rem", marginBottom: 12 }}>
            Dados da entrega
          </h2>
          <dl className="kv" style={{ margin: 0 }}>
            <dt>Cliente</dt>
            <dd>{pedido.nome_cliente}</dd>

            <dt>Telefone</dt>
            <dd>{pedido.telefone}</dd>

            <dt>Endereço</dt>
            <dd>{formatarEnderecoPedido(pedido)}</dd>

            <dt>Pagamento</dt>
            <dd>
              {PAGAMENTOS_ROTULO[pedido.forma_pagamento] ??
                pedido.forma_pagamento?.toUpperCase()}
            </dd>
          </dl>
        </section>

        <section className="panel" aria-labelledby="titulo-historico-pedido">
          <h2 id="titulo-historico-pedido" style={{ fontSize: "1.15rem", marginBottom: 12 }}>
            Linha do tempo
          </h2>
          <LinhaDoTempoPedido pedido={pedido} />
        </section>
      </div>

      {/* Ações de cancelamento pelo cliente (apenas em recebido ou em_preparo) */}
      {cancelavel && (
        <section className="panel row between" aria-label="Opções de cancelamento">
          <div>
            <div className="strong">Precisa desistir do pedido?</div>
            <p className="muted small" style={{ margin: "2px 0 0" }}>
              O cancelamento é permitido enquanto o pedido estiver aguardando confirmação ou em
              preparo.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setModalCancelarAberto(true)}
          >
            <Icon name="ban" size={16} /> Cancelar pedido
          </button>
        </section>
      )}

      {bloqueadoParaCancelamento && (
        <p className="muted small center" style={{ margin: 0 }}>
          O preparo já foi concluído — o cancelamento pelo aplicativo não está mais disponível
          nesta etapa.
        </p>
      )}

      {/* Modal de confirmação de cancelamento com motivo opcional */}
      {modalCancelarAberto && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-cancelar-titulo"
          onClick={(e) => {
            if (e.target === e.currentTarget && !cancelarMutation.isPending) {
              setModalCancelarAberto(false);
            }
          }}
        >
          <div className="modal-box" style={{ maxWidth: 460 }}>
            <div className="m-hd">
              <h3 id="modal-cancelar-titulo">Cancelar o pedido {codigo}?</h3>
            </div>
            <div className="m-bd stack" style={{ gap: 12 }}>
              <p className="muted" style={{ margin: 0 }}>
                Esta ação encerra o pedido imediatamente e avisa o estabelecimento. Não será
                possível desfazer depois de confirmar.
              </p>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="motivo-cancelamento">
                  Motivo do cancelamento (opcional)
                </label>
                <input
                  id="motivo-cancelamento"
                  type="text"
                  maxLength={140}
                  value={motivoCancelamento}
                  onChange={(e) => setMotivoCancelamento(e.target.value)}
                  placeholder="Ex.: Errei o endereço, mudei de ideia..."
                />
              </div>
            </div>
            <div className="m-ft">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={cancelarMutation.isPending}
                onClick={() => setModalCancelarAberto(false)}
              >
                Manter pedido
              </button>
              <button
                type="button"
                className="btn btn-danger-solid"
                disabled={cancelarMutation.isPending}
                onClick={() => cancelarMutation.mutate()}
              >
                {cancelarMutation.isPending
                  ? "Cancelando..."
                  : "Confirmar cancelamento"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Rota: /pedidos/[id] — Acompanhamento detalhado do pedido em tempo real
export default function DetalhesPedidoPage() {
  return (
    <Suspense
      fallback={
        <div className="container" style={{ maxWidth: 820 }}>
          <div className="panel center muted" style={{ padding: "48px 20px" }}>
            Carregando acompanhamento...
          </div>
        </div>
      }
    >
      <ConteudoDetalhePedido />
    </Suspense>
  );
}
