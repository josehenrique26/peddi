"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { BadgeStatus } from "@/components/BadgeStatus";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import {
  BarraEtapasPedido,
  LinhaDoTempoPedido,
} from "@/components/OrderTracker";
import { TotalsBox } from "@/components/TotalsBox";
import { usePedidoDetalhe } from "@/hooks/usePedidoDetalhe";
import { brl, codigoPedidoCurto, quando } from "@/lib/format";
import { PAGAMENTOS_ROTULO } from "@/lib/reports";
import {
  formatarEnderecoPedido,
  nomeItemDoPedido,
} from "@/services/pedidos";

const ESTADOS_FORA_DA_BARRA = new Set([
  "cancelado",
  "rejeitado",
  "nao_concluido",
]);

function ConteudoDetalhePedido() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const pedidoId = params?.id ?? "";
  const recemCriado = searchParams.get("novo") === "1";

  const { data: pedido, isLoading, error } = usePedidoDetalhe(pedidoId);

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

  const saiuParaEntrega = pedido.status === "saiu_para_entrega";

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

      {saiuParaEntrega && pedido.codigo_entrega && (
        <div className="codebox" role="region" aria-label="Código de confirmação da entrega">
          <div>
            <div className="codebox-label">Código de confirmação da entrega</div>
            <div className="codebox-note">
              Informe este código ao entregador apenas quando receber os seus produtos.
            </div>
          </div>
          <div className="code" aria-label={pedido.codigo_entrega.split("").join(" ")}>
            {pedido.codigo_entrega}
          </div>
        </div>
      )}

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
