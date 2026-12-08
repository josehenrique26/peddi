"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { ProductImage } from "@/components/ProductImage";
import { QtyStepper } from "@/components/QtyStepper";
import { useToast } from "@/components/ToastProvider";
import { TotalsBox } from "@/components/TotalsBox";
import {
  calcularTotais,
  MAX_CARACTERES_OBSERVACAO,
  MAX_QUANTIDADE_POR_ITEM,
  totalDaLinha,
} from "@/lib/carrinho";
import { brl } from "@/lib/format";
import { listarProdutosDaLoja, obterLojaPorId } from "@/services/cardapio";
import { useCarrinho } from "@/stores/cart-store";

// Rota: /carrinho — Revisão de itens, quantidades, observações e resumo financeiro antes do checkout
export default function CarrinhoPage() {
  const { avisar } = useToast();

  const lojaId = useCarrinho((state) => state.lojaId);
  const itens = useCarrinho((state) => state.itens);
  const atualizarQuantidade = useCarrinho((state) => state.atualizarQuantidade);
  const definirObservacao = useCarrinho((state) => state.definirObservacao);
  const removerItem = useCarrinho((state) => state.removerItem);
  const limparCarrinho = useCarrinho((state) => state.limparCarrinho);

  const [confirmarLimpeza, setConfirmarLimpeza] = useState(false);

  const { data: loja } = useQuery({
    queryKey: ["checkout-loja", lojaId],
    queryFn: () => obterLojaPorId(lojaId),
    enabled: itens.length > 0,
  });

  const { data: catalogoLoja = [] } = useQuery({
    queryKey: ["cardapio-produtos", loja?.id],
    queryFn: () => listarProdutosDaLoja(loja!.id),
    enabled: Boolean(loja?.id) && itens.length > 0,
  });

  const taxaEntrega = loja?.taxa_entrega ?? 0;
  const totais = calcularTotais(itens, taxaEntrega);

  const idsIndisponiveis = new Set(
    catalogoLoja.filter((p) => !p.disponivel).map((p) => p.id),
  );
  const temItemIndisponivel = itens.some((i) => idsIndisponiveis.has(i.produtoId));
  const lojaFechada = Boolean(loja && !loja.ativo);
  const bloqueadoParaCheckout = temItemIndisponivel || lojaFechada;

  function handleRemoverItem(produtoId: string, nome: string) {
    removerItem(produtoId);
    avisar(`"${nome}" removido do carrinho.`, "info");
  }

  function handleLimparCarrinho() {
    limparCarrinho();
    setConfirmarLimpeza(false);
    avisar("Carrinho esvaziado.", "info");
  }

  if (itens.length === 0) {
    return (
      <div className="container narrow">
        <EmptyState
          icone="cart"
          titulo="Seu carrinho está vazio"
          descricao="Escolha produtos no cardápio de um estabelecimento para montar o seu pedido."
          acao={
            <Link href="/cardapio" className="btn btn-primary">
              <Icon name="book" size={16} /> Ver cardápio
            </Link>
          }
        />
      </div>
    );
  }

  const linkCardapio = loja?.slug ? `/cardapio?loja=${loja.slug}` : "/cardapio";

  return (
    <div className="container" style={{ paddingBottom: 48 }}>
      <h1 className="page-title" style={{ margin: "6px 0 18px" }}>
        Seu carrinho
      </h1>

      {temItemIndisponivel && (
        <div className="banner bn-err" role="alert" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={20} />
          <div>
            Um ou mais itens do seu carrinho ficaram indisponíveis no cardápio. Remova-os para
            prosseguir ao checkout.
          </div>
        </div>
      )}

      {lojaFechada && (
        <div className="banner bn-warn" role="status" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={20} />
          <div>
            <strong>{loja?.nome}</strong> está fechado no momento e não pode receber novos
            pedidos agora.
          </div>
        </div>
      )}

      <div className="two-col">
        {/* Coluna esquerda: Lista de itens e ações do carrinho */}
        <section className="panel" aria-label="Itens no carrinho">
          <div className="lines">
            {itens.map((item) => {
              const indisponivel = idsIndisponiveis.has(item.produtoId);

              return (
                <div key={item.produtoId} className="line">
                  <ProductImage
                    nome={item.nome}
                    imagemUrl={item.imagemUrl}
                    emoji={item.emoji}
                    tamanho="sm"
                  />

                  <div style={{ minWidth: 0 }}>
                    <div className="strong">{item.nome}</div>
                    <div className="muted small">{brl(item.preco)} cada</div>

                    {indisponivel ? (
                      <span className="badge b-red" style={{ marginTop: 6 }}>
                        <Icon name="alert" size={13} /> Indisponível: remova para continuar
                      </span>
                    ) : (
                      <input
                        type="text"
                        className="line-note"
                        maxLength={MAX_CARACTERES_OBSERVACAO}
                        value={item.observacao}
                        onChange={(e) => definirObservacao(item.produtoId, e.target.value)}
                        placeholder="Observação (ex.: sem cebola)"
                        aria-label={`Observação para ${item.nome}`}
                      />
                    )}
                  </div>

                  <div className="right">
                    <QtyStepper
                      nomeProduto={item.nome}
                      quantidade={item.quantidade}
                      maximo={indisponivel ? item.quantidade : MAX_QUANTIDADE_POR_ITEM}
                      aoDiminuir={() => atualizarQuantidade(item.produtoId, item.quantidade - 1)}
                      aoAumentar={() => atualizarQuantidade(item.produtoId, item.quantidade + 1)}
                    />
                    <div className="strong line-total">{brl(totalDaLinha(item))}</div>
                    <button
                      type="button"
                      className="linkish small"
                      onClick={() => handleRemoverItem(item.produtoId, item.nome)}
                    >
                      Remover
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="actions-row">
            <Link href={linkCardapio} className="btn btn-ghost btn-sm">
              <Icon name="plus" size={15} /> Continuar comprando
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirmarLimpeza(true)}
            >
              <Icon name="trash" size={15} /> Limpar carrinho
            </button>
          </div>
        </section>

        {/* Coluna direita: Resumo financeiro e botão para o checkout */}
        <aside className="panel sticky-side" aria-labelledby="titulo-resumo-carrinho">
          <h3 id="titulo-resumo-carrinho" style={{ marginBottom: 14 }}>
            Resumo
          </h3>

          <TotalsBox subtotal={totais.subtotal} taxaEntrega={totais.taxaEntrega} />

          {bloqueadoParaCheckout ? (
            <button
              type="button"
              disabled
              className="btn btn-primary btn-lg btn-block"
              style={{ marginTop: 16 }}
            >
              Ir para o checkout
            </button>
          ) : (
            <Link
              href="/checkout"
              className="btn btn-primary btn-lg btn-block"
              style={{ marginTop: 16 }}
            >
              Ir para o checkout
            </Link>
          )}
        </aside>
      </div>

      <ConfirmDialog
        aberto={confirmarLimpeza}
        titulo="Limpar carrinho?"
        descricao="Todos os itens adicionados serão removidos do seu carrinho."
        textoConfirmar="Limpar carrinho"
        perigo
        aoConfirmar={handleLimparCarrinho}
        aoCancelar={() => setConfirmarLimpeza(false)}
      />
    </div>
  );
}
