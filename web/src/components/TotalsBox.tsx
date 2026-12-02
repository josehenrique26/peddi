"use client";

import { brl } from "@/lib/format";

interface TotalsBoxProps {
  subtotal: number;
  taxaEntrega: number;
  rotuloSubtotal?: string;
}

/** Bloco reutilizável de resumo financeiro (.totals / .grand do Design System). */
export function TotalsBox({
  subtotal,
  taxaEntrega,
  rotuloSubtotal = "Subtotal",
}: TotalsBoxProps) {
  const total = subtotal + taxaEntrega;

  return (
    <div className="totals" aria-label="Resumo de valores">
      <div>
        <span className="muted">{rotuloSubtotal}</span>
        <span>{brl(subtotal)}</span>
      </div>
      <div>
        <span className="muted">Taxa de entrega</span>
        <span>{taxaEntrega === 0 ? "Grátis" : brl(taxaEntrega)}</span>
      </div>
      <div className="grand">
        <span>Total</span>
        <span>{brl(total)}</span>
      </div>
    </div>
  );
}
