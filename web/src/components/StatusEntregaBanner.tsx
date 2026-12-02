"use client";

import { Icon } from "@/components/Icon";
import type { OrderRecord } from "@/lib/demo-orders";
import { quando } from "@/lib/format";

/**
 * Regra de segurança do fluxo de entrega (RF-CLI-08):
 * O código de 4 dígitos aparece exclusivamente enquanto o pedido está em rota ('saiu_para_entrega').
 */
export function deveExibirCodigoEntrega(pedido: OrderRecord): boolean {
  return (
    pedido.status === "saiu_para_entrega" &&
    Boolean(pedido.codigo_entrega && pedido.codigo_entrega.trim().length > 0)
  );
}

function extrairUltimoMotivo(pedido: OrderRecord): string | null {
  if (pedido.motivo_falha) return pedido.motivo_falha;
  const hist = pedido.order_history ?? [];
  for (let i = hist.length - 1; i >= 0; i--) {
    if (hist[i].nota) return hist[i].nota ?? null;
  }
  return null;
}

function extrairHorarioEstado(pedido: OrderRecord, alvo: string): string | null {
  const hist = pedido.order_history ?? [];
  const encontrado = [...hist].reverse().find((ev) => ev.para_status === alvo);
  return encontrado?.alterado_em ?? null;
}

interface StatusEntregaBannerProps {
  pedido: OrderRecord;
}

/**
 * Exibe o cartão destacado do código de 4 dígitos somente em 'saiu_para_entrega'
 * ou o banner explicativo correspondente para estados finais e incidentes de entrega.
 */
export function StatusEntregaBanner({ pedido }: StatusEntregaBannerProps) {
  if (deveExibirCodigoEntrega(pedido)) {
    const codigo = pedido.codigo_entrega!.trim();

    return (
      <section
        className="codebox"
        role="region"
        aria-label="Código de confirmação da entrega"
      >
        <div>
          <div className="codebox-label">
            <Icon name="key" size={14} /> Código de confirmação da entrega
          </div>
          <p className="codebox-note" style={{ marginBottom: 0 }}>
            Informe este código ao entregador apenas quando receber os seus produtos.
          </p>
        </div>
        <div className="code" aria-label={`Código ${codigo.split("").join(" ")}`}>
          {codigo}
        </div>
      </section>
    );
  }

  const motivo = extrairUltimoMotivo(pedido);

  if (pedido.status === "entregue") {
    const horarioEntrega = extrairHorarioEstado(pedido, "entregue");
    return (
      <div className="banner bn-ok" role="status">
        <Icon name="checkc" size={20} />
        <div>
          <strong>Entrega confirmada!</strong>{" "}
          {horarioEntrega
            ? `Concluída ${quando(horarioEntrega)}. Bom apetite!`
            : "Seu pedido foi entregue com sucesso. Bom apetite!"}
        </div>
      </div>
    );
  }

  if (pedido.status === "cancelado") {
    return (
      <div className="banner bn-warn" role="status">
        <Icon name="ban" size={20} />
        <div>
          <strong>Pedido cancelado.</strong>
          {motivo && (
            <>
              <br />
              <span>Motivo: {motivo}</span>
            </>
          )}
          <br />
          <span>Este é um estado final: o pedido não pode mais ser alterado.</span>
        </div>
      </div>
    );
  }

  if (pedido.status === "rejeitado") {
    return (
      <div className="banner bn-err" role="status">
        <Icon name="xc" size={20} />
        <div>
          <strong>Pedido rejeitado pelo estabelecimento.</strong>
          {motivo && (
            <>
              <br />
              <span>Motivo: {motivo}</span>
            </>
          )}
          <br />
          <span>Este é um estado final: o pedido não seguirá para preparo.</span>
        </div>
      </div>
    );
  }

  if (pedido.status === "nao_concluido") {
    return (
      <div className="banner bn-err" role="status">
        <Icon name="alert" size={20} />
        <div>
          <strong>Entrega não concluída.</strong>
          {motivo && (
            <>
              <br />
              <span>Justificativa registrada pelo entregador: {motivo}</span>
            </>
          )}
        </div>
      </div>
    );
  }

  if (pedido.status === "bloqueado") {
    return (
      <div className="banner bn-err" role="alert">
        <Icon name="alert" size={20} />
        <div>
          <strong>Confirmação por código bloqueada.</strong> Foram atingidas as tentativas
          máximas de validação. Fale com o entregador ou com o estabelecimento.
        </div>
      </div>
    );
  }

  return null;
}
