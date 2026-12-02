"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Icon } from "@/components/Icon";
import { ProductImage } from "@/components/ProductImage";
import { QtyStepper } from "@/components/QtyStepper";
import { useToast } from "@/components/ToastProvider";
import {
  MAX_CARACTERES_OBSERVACAO,
  MAX_QUANTIDADE_POR_ITEM,
} from "@/lib/carrinho";
import { brl } from "@/lib/format";
import { useCarrinho } from "@/stores/cart-store";

interface CardProdutoProps {
  id: string;
  lojaId: string;
  nomeLoja?: string;
  categoriaNome?: string;
  nome: string;
  descricao?: string;
  preco: number;
  imagemUrl?: string | null;
  emoji?: string | null;
  disponivel?: boolean;
  lojaAtiva?: boolean;
}

// Cartão de produto no cardápio do cliente (.pcard do Design System)
export function CardProduto({
  id,
  lojaId,
  nomeLoja = "este estabelecimento",
  categoriaNome = "",
  nome,
  descricao,
  preco,
  imagemUrl = null,
  emoji = "🍕",
  disponivel = true,
  lojaAtiva = true,
}: CardProdutoProps) {
  const { avisar } = useToast();

  const itemNoCarrinho = useCarrinho((state) =>
    state.lojaId === lojaId
      ? state.itens.find((item) => item.produtoId === id) ?? null
      : null,
  );
  const adicionarItem = useCarrinho((state) => state.adicionarItem);
  const diminuirItem = useCarrinho((state) => state.diminuirItem);
  const definirObservacao = useCarrinho((state) => state.definirObservacao);
  const limparCarrinho = useCarrinho((state) => state.limparCarrinho);

  const quantidade = itemNoCarrinho?.quantidade ?? 0;
  const observacaoSalva = itemNoCarrinho?.observacao ?? "";

  const [editandoObs, setEditandoObs] = useState(false);
  const [textoObs, setTextoObs] = useState(observacaoSalva);
  const [confirmarTrocaLoja, setConfirmarTrocaLoja] = useState(false);

  useEffect(() => {
    setTextoObs(observacaoSalva);
    if (observacaoSalva) setEditandoObs(true);
    if (quantidade === 0) setEditandoObs(false);
  }, [observacaoSalva, quantidade]);

  const podeComprar = disponivel && lojaAtiva;

  function dadosProduto() {
    return {
      produtoId: id,
      nome,
      preco,
      imagemUrl: imagemUrl ?? null,
      emoji: emoji || "🍕",
    };
  }

  function handleAdicionar() {
    const resultado = adicionarItem(lojaId, dadosProduto());

    if (resultado === "limite_atingido") {
      avisar(`Limite máximo de ${MAX_QUANTIDADE_POR_ITEM} unidades por item.`, "info");
      return;
    }

    if (resultado === "outra_loja") {
      setConfirmarTrocaLoja(true);
      return;
    }

    if (quantidade === 0) {
      avisar(`"${nome}" adicionado ao carrinho.`);
    }
  }

  function confirmarSubstituicaoDeLoja() {
    limparCarrinho();
    adicionarItem(lojaId, dadosProduto());
    setConfirmarTrocaLoja(false);
    avisar(`Carrinho atualizado com item de ${nomeLoja}.`);
  }

  return (
    <>
      <article className={podeComprar ? "pcard" : "pcard off"}>
        <div className="pcard-main">
          <ProductImage
            nome={nome}
            imagemUrl={imagemUrl}
            emoji={emoji}
            referenciaCor={categoriaNome || nome}
          />

          <div className="info">
            <h3>{nome}</h3>
            {descricao && <p className="desc">{descricao}</p>}

            <div className="foot">
              <span className="price">{brl(preco)}</span>

              {!disponivel ? (
                <span className="badge b-gray">Indisponível</span>
              ) : !lojaAtiva ? (
                <span className="badge b-gray">Loja fechada</span>
              ) : quantidade > 0 ? (
                <QtyStepper
                  nomeProduto={nome}
                  quantidade={quantidade}
                  aoDiminuir={() => diminuirItem(id)}
                  aoAumentar={handleAdicionar}
                />
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleAdicionar}
                >
                  <Icon name="plus" size={15} /> Adicionar
                </button>
              )}
            </div>
          </div>
        </div>

        {quantidade > 0 && podeComprar && (
          <div className="pcard-note">
            {editandoObs ? (
              <div>
                <label className="sr" htmlFor={`obs-${id}`}>
                  Observação para {nome}
                </label>
                <input
                  id={`obs-${id}`}
                  type="text"
                  maxLength={MAX_CARACTERES_OBSERVACAO}
                  value={textoObs}
                  onChange={(e) => {
                    const valor = e.target.value;
                    setTextoObs(valor);
                    definirObservacao(id, valor);
                  }}
                  placeholder="Alguma observação? Ex.: sem cebola, bem assada..."
                />
              </div>
            ) : (
              <button
                type="button"
                className="linkish small"
                onClick={() => setEditandoObs(true)}
              >
                + Adicionar observação ao item
              </button>
            )}
          </div>
        )}
      </article>

      <ConfirmDialog
        aberto={confirmarTrocaLoja}
        titulo="Seu carrinho é de outro estabelecimento"
        descricao={`Você já possui itens de outra loja no carrinho. Deseja esvaziar o carrinho atual para adicionar "${nome}" de ${nomeLoja}?`}
        textoConfirmar="Esvaziar e adicionar"
        perigo
        aoConfirmar={confirmarSubstituicaoDeLoja}
        aoCancelar={() => setConfirmarTrocaLoja(false)}
      />
    </>
  );
}
