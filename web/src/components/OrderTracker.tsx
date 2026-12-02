"use client";

import { Icon } from "@/components/Icon";
import type { OrderHistoryRecord, OrderRecord } from "@/lib/demo-orders";
import { hora, paraTimestamp, quando } from "@/lib/format";
import { ESTADOS_PEDIDO, normalizarStatusKanban } from "@/lib/reports";

const ETAPAS_FLUXO = [
  { chave: "recebido", rotulo: "Recebido", icone: "inbox" },
  { chave: "em_preparo", rotulo: "Em preparo", icone: "clock" },
  { chave: "pronto", rotulo: "Pronto", icone: "checkc" },
  { chave: "saiu_para_entrega", rotulo: "Saiu para entrega", icone: "bike" },
  { chave: "entregue", rotulo: "Entregue", icone: "check" },
] as const;

interface BarraEtapasPedidoProps {
  status: string;
  historico?: OrderHistoryRecord[];
}

/** Barra horizontal/vertical de progresso das 5 etapas do pedido (.track do Design System). */
export function BarraEtapasPedido({
  status,
  historico = [],
}: BarraEtapasPedidoProps) {
  const statusNormalizado = normalizarStatusKanban(status);
  const indiceAtual = ETAPAS_FLUXO.findIndex((e) => e.chave === statusNormalizado);

  return (
    <ol className="track" aria-label="Progresso do pedido">
      {ETAPAS_FLUXO.map((etapa, idx) => {
        const eventoEtapa = historico.find(
          (ev) => normalizarStatusKanban(ev.para_status) === etapa.chave,
        );
        const concluida =
          indiceAtual > idx || (indiceAtual === idx && etapa.chave === "entregue");
        const atual = indiceAtual === idx && etapa.chave !== "entregue";
        const classe = concluida ? "done" : atual ? "cur" : "";

        return (
          <li
            key={etapa.chave}
            className={classe}
            aria-current={atual ? "step" : undefined}
          >
            <span className="dot">
              <Icon name={concluida ? "check" : etapa.icone} size={16} />
            </span>
            <span>
              {etapa.rotulo}
              {eventoEtapa && (
                <>
                  <br />
                  <small>{hora(eventoEtapa.alterado_em)}</small>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

interface LinhaDoTempoPedidoProps {
  pedido: OrderRecord;
}

/** Linha do tempo cronológica alimentada por `order_history` (.tl do Design System). */
export function LinhaDoTempoPedido({ pedido }: LinhaDoTempoPedidoProps) {
  const eventosBrutos: OrderHistoryRecord[] =
    pedido.order_history && pedido.order_history.length > 0
      ? pedido.order_history
      : [
          {
            id: `sintetico_${pedido.id}`,
            order_id: pedido.id,
            de_status: null,
            para_status: pedido.status,
            autor_rotulo: pedido.status === "recebido" ? "Cliente" : "Sistema",
            nota: pedido.motivo_falha ?? null,
            alterado_em: pedido.created_at,
          },
        ];

  const eventosOrdenados = [...eventosBrutos].sort(
    (a, b) => paraTimestamp(b.alterado_em) - paraTimestamp(a.alterado_em),
  );

  return (
    <ol className="tl" aria-label="Histórico de atualizações do pedido">
      {eventosOrdenados.map((evento) => {
        const info = ESTADOS_PEDIDO[evento.para_status] ?? {
          rotulo: evento.para_status.replace(/_/g, " "),
        };

        return (
          <li key={evento.id}>
            <div className="strong">{info.rotulo}</div>
            <div className="n">
              {quando(evento.alterado_em)} · {evento.autor_rotulo || "Sistema"}
              {evento.nota && (
                <>
                  <br />
                  <span>Motivo/obs.: {evento.nota}</span>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
