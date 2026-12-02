"use client";

import Link from "next/link";
import { BadgeStatus } from "@/components/BadgeStatus";
import { Icon } from "@/components/Icon";
import { brl, codigoPedidoCurto, plural, quando } from "@/lib/format";
import {
  contarUnidadesPedido,
  type PedidoClienteRecord,
  resumirItensPedido,
} from "@/services/pedidos";

interface OrderCardClienteProps {
  pedido: PedidoClienteRecord;
}

/** Cartão resumido de um pedido na listagem /pedidos do cliente. */
export function OrderCardCliente({ pedido }: OrderCardClienteProps) {
  const codigo = codigoPedidoCurto(pedido);
  const nomeLoja = pedido.establishments?.nome || "Estabelecimento";
  const unidades = contarUnidadesPedido(pedido);
  const emEntrega =
    pedido.status === "saiu_para_entrega" || pedido.status === "em_entrega";

  return (
    <Link
      href={`/pedidos/${pedido.id}`}
      className="card pad"
      style={{
        display: "block",
        textDecoration: "none",
        color: "inherit",
        transition: "border-color 0.15s, box-shadow 0.15s",
      }}
    >
      <div className="row between">
        <div>
          <span className="order-id">{codigo}</span>
          <div className="muted small" style={{ marginTop: 2 }}>
            {nomeLoja} · {quando(pedido.created_at)}
          </div>
        </div>

        <BadgeStatus status={pedido.status} />
      </div>

      <p className="order-items small" style={{ margin: "10px 0" }}>
        {resumirItensPedido(pedido)}
      </p>

      {emEntrega && (
        <div
          className="banner bn-info"
          style={{ padding: "8px 12px", marginBottom: 10, fontSize: "0.85rem" }}
        >
          <Icon name="key" size={16} />
          <span>
            Pedido a caminho! Toque para consultar o <strong>código de 4 dígitos</strong>.
          </span>
        </div>
      )}

      <div
        className="row between"
        style={{ paddingTop: 10, borderTop: "1px solid var(--line-2)" }}
      >
        <span className="muted small">
          {unidades > 0
            ? `${unidades} ${plural(unidades, "item", "itens")}`
            : "Toque para acompanhar"}
        </span>
        <span className="price">{brl(pedido.total)}</span>
      </div>
    </Link>
  );
}
