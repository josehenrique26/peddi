"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { calcularSubtotal, contarItens } from "@/lib/carrinho";
import { brl, plural } from "@/lib/format";
import { useCarrinho } from "@/stores/cart-store";

interface BarraCarrinhoFlutuanteProps {
  /** Quando informado, oculta a barra flutuante caso o carrinho pertença a outra loja. */
  lojaAtualId?: string;
}

/**
 * Indicador flutuante fixo no rodapé do cardápio (.cartbar do Design System).
 * Exibe total de itens e subtotal em tempo real e leva direto para o checkout (/carrinho).
 */
export function BarraCarrinhoFlutuante({ lojaAtualId }: BarraCarrinhoFlutuanteProps) {
  const lojaCarrinhoId = useCarrinho((state) => state.lojaId);
  const itens = useCarrinho((state) => state.itens);

  const quantidadeTotal = contarItens(itens);
  const subtotal = calcularSubtotal(itens);

  const pertenceAOutraLoja =
    Boolean(lojaAtualId) && Boolean(lojaCarrinhoId) && lojaCarrinhoId !== lojaAtualId;

  if (quantidadeTotal === 0 || pertenceAOutraLoja) {
    return null;
  }

  return (
    <div className="cartbar" role="region" aria-label="Resumo rápido do carrinho">
      <Link href="/carrinho">
        <span className="row" style={{ gap: 8 }}>
          <Icon name="cart" size={18} />
          <span>
            Ver carrinho · {quantidadeTotal} {plural(quantidadeTotal, "item", "itens")}
          </span>
        </span>
        <span>{brl(subtotal)}</span>
      </Link>
    </div>
  );
}
