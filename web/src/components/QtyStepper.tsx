"use client";

import { MAX_QUANTIDADE_POR_ITEM } from "@/lib/carrinho";

interface QtyStepperProps {
  nomeProduto: string;
  quantidade: number;
  maximo?: number;
  aoDiminuir: () => void;
  aoAumentar: () => void;
}

/** Controle acessível "− N +" de quantidade reutilizado no cardápio e no carrinho. */
export function QtyStepper({
  nomeProduto,
  quantidade,
  maximo = MAX_QUANTIDADE_POR_ITEM,
  aoDiminuir,
  aoAumentar,
}: QtyStepperProps) {
  return (
    <div className="qty" role="group" aria-label={`Quantidade de ${nomeProduto}`}>
      <button
        type="button"
        aria-label={`Diminuir quantidade de ${nomeProduto}`}
        onClick={aoDiminuir}
      >
        −
      </button>
      <output aria-live="polite">{quantidade}</output>
      <button
        type="button"
        aria-label={`Aumentar quantidade de ${nomeProduto}`}
        disabled={quantidade >= maximo}
        onClick={aoAumentar}
      >
        +
      </button>
    </div>
  );
}
