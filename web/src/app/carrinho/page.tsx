"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { ProductImage } from "@/components/ProductImage";
import { QtyStepper } from "@/components/QtyStepper";
import { useToast } from "@/components/ToastProvider";
import { TotalsBox } from "@/components/TotalsBox";
import {
  calcularTotais,
  contarItens,
  MAX_CARACTERES_OBSERVACAO,
  MAX_QUANTIDADE_POR_ITEM,
  totalDaLinha,
} from "@/lib/carrinho";
import { brl, plural } from "@/lib/format";
import { checkoutSchema } from "@/lib/schemas";
import { supabase } from "@/lib/supabase";
import { listarProdutosDaLoja, obterLojaPorId } from "@/services/cardapio";
import { useCarrinho } from "@/stores/cart-store";

type CheckoutFormData = z.infer<typeof checkoutSchema>;

// Rota: /carrinho — Resumo completo dos itens com taxa real da loja + formulário de checkout
export default function CarrinhoPage() {
  const router = useRouter();
  const { avisar } = useToast();

  const lojaId = useCarrinho((state) => state.lojaId);
  const itens = useCarrinho((state) => state.itens);
  const atualizarQuantidade = useCarrinho((state) => state.atualizarQuantidade);
  const definirObservacao = useCarrinho((state) => state.definirObservacao);
  const removerItem = useCarrinho((state) => state.removerItem);
  const limparCarrinho = useCarrinho((state) => state.limparCarrinho);

  const [carregando, setCarregando] = useState(false);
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
  const qtdTotal = contarItens(itens);

  const idsIndisponiveis = new Set(
    catalogoLoja.filter((p) => !p.disponivel).map((p) => p.id),
  );
  const temItemIndisponivel = itens.some((i) => idsIndisponiveis.has(i.produtoId));

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      formaPagamento: "pix",
    },
  });

  async function buscarCep(cepDigitado: string) {
    const cepLimpo = cepDigitado.replace(/\D/g, "");
    if (cepLimpo.length === 8) {
      try {
        const res = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
        const dados = await res.json();
        if (!dados.erro) {
          setValue("logradouro", dados.logradouro);
          setValue("bairro", dados.bairro);
          setValue("cidade", dados.localidade);
        }
      } catch {
        // Tratado na etapa de integração dedicada ao ViaCEP
      }
    }
  }

  async function onSubmit(data: CheckoutFormData) {
    if (itens.length === 0) return;

    try {
      setCarregando(true);

      const { data: pedido, error: erroPedido } = await supabase
        .from("orders")
        .insert({
          establishment_id: loja?.id ?? null,
          nome_cliente: data.nome,
          telefone: data.telefone,
          cep: data.cep,
          endereco: `${data.logradouro}, ${data.numero}`,
          bairro: data.bairro,
          cidade: data.cidade,
          complemento: data.complemento || null,
          forma_pagamento: data.formaPagamento,
          subtotal: totais.subtotal,
          taxa_entrega: totais.taxaEntrega,
          total: totais.total,
          status: "recebido",
        })
        .select()
        .single();

      if (erroPedido) throw erroPedido;

      const itensDoPedido = itens.map((item) => ({
        order_id: pedido.id,
        product_id: item.produtoId,
        nome_produto: item.nome,
        quantidade: item.quantidade,
        preco_unitario: item.preco,
        observacao: item.observacao || null,
      }));

      await supabase.from("order_items").insert(itensDoPedido);

      limparCarrinho();
      router.push(`/pedidos/${pedido.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Não foi possível enviar o pedido.";
      avisar(`Erro ao finalizar pedido: ${msg}`, "err");
    } finally {
      setCarregando(false);
    }
  }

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
          descricao="Escolha itens no cardápio para montar seu pedido e finalizar a entrega."
          acao={
            <Link href="/cardapio" className="btn btn-primary">
              <Icon name="book" size={16} /> Ver cardápio
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingBottom: 48 }}>
      <div className="row between" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>
            Carrinho e Checkout
          </h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            {loja ? (
              <>
                Pedido em <strong>{loja.nome}</strong> · {qtdTotal}{" "}
                {plural(qtdTotal, "item", "itens")}
              </>
            ) : (
              <>
                {qtdTotal} {plural(qtdTotal, "item", "itens")} no carrinho
              </>
            )}
          </p>
        </div>

        <Link
          href={loja?.slug ? `/cardapio?empresa=${loja.slug}` : "/cardapio"}
          className="btn btn-ghost btn-sm"
        >
          <Icon name="back" size={15} /> Adicionar mais itens
        </Link>
      </div>

      {temItemIndisponivel && (
        <div className="banner bn-err" role="alert" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={20} />
          <div>
            Um ou mais itens do seu carrinho ficaram indisponíveis no cardápio. Remova-os para
            prosseguir com o pedido.
          </div>
        </div>
      )}

      {loja && !loja.ativo && (
        <div className="banner bn-warn" role="status" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={20} />
          <div>
            <strong>{loja.nome}</strong> está fechado no momento e não pode receber novos
            pedidos agora.
          </div>
        </div>
      )}

      <div className="two-col">
        {/* Coluna 1: Itens do carrinho e resumo financeiro */}
        <section className="panel" aria-labelledby="titulo-itens">
          <div className="panel-hd">
            <h2 id="titulo-itens" style={{ fontSize: "1.2rem" }}>
              Itens do pedido
            </h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirmarLimpeza(true)}
            >
              <Icon name="trash" size={15} /> Limpar
            </button>
          </div>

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
                        <Icon name="alert" size={13} /> Indisponível no momento
                      </span>
                    ) : (
                      <input
                        type="text"
                        className="line-note"
                        maxLength={MAX_CARACTERES_OBSERVACAO}
                        value={item.observacao}
                        onChange={(e) => definirObservacao(item.produtoId, e.target.value)}
                        placeholder="Observação (ex.: sem cebola, ponto da carne)"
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

          <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
            <TotalsBox subtotal={totais.subtotal} taxaEntrega={totais.taxaEntrega} />
          </div>
        </section>

        {/* Coluna 2: Formulário de entrega e pagamento */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="panel sticky-side"
          noValidate
        >
          <h2 style={{ fontSize: "1.2rem", marginBottom: 14 }}>Dados para entrega</h2>

          <div className="field">
            <label htmlFor="chk-nome">
              Seu nome <span className="req">*</span>
            </label>
            <input
              id="chk-nome"
              type="text"
              placeholder="Ex.: Maria Silva"
              aria-invalid={Boolean(errors.nome)}
              {...register("nome")}
            />
            {errors.nome && <span className="err">{errors.nome.message}</span>}
          </div>

          <div className="two">
            <div className="field">
              <label htmlFor="chk-telefone">
                Telefone <span className="req">*</span>
              </label>
              <input
                id="chk-telefone"
                type="tel"
                placeholder="(83) 99999-9999"
                aria-invalid={Boolean(errors.telefone)}
                {...register("telefone")}
              />
              {errors.telefone && <span className="err">{errors.telefone.message}</span>}
            </div>

            <div className="field">
              <label htmlFor="chk-cep">
                CEP <span className="req">*</span>
              </label>
              <input
                id="chk-cep"
                type="text"
                placeholder="58000-000"
                aria-invalid={Boolean(errors.cep)}
                {...register("cep", {
                  onChange: (e) => buscarCep(e.target.value),
                })}
              />
              {errors.cep && <span className="err">{errors.cep.message}</span>}
            </div>
          </div>

          <div className="two">
            <div className="field">
              <label htmlFor="chk-logradouro">
                Rua / Avenida <span className="req">*</span>
              </label>
              <input
                id="chk-logradouro"
                type="text"
                placeholder="Ex.: Rua das Oliveiras"
                aria-invalid={Boolean(errors.logradouro)}
                {...register("logradouro")}
              />
              {errors.logradouro && <span className="err">{errors.logradouro.message}</span>}
            </div>

            <div className="field">
              <label htmlFor="chk-numero">
                Número <span className="req">*</span>
              </label>
              <input
                id="chk-numero"
                type="text"
                placeholder="Ex.: 214"
                aria-invalid={Boolean(errors.numero)}
                {...register("numero")}
              />
              {errors.numero && <span className="err">{errors.numero.message}</span>}
            </div>
          </div>

          <div className="two">
            <div className="field">
              <label htmlFor="chk-bairro">
                Bairro <span className="req">*</span>
              </label>
              <input
                id="chk-bairro"
                type="text"
                placeholder="Ex.: Centro"
                aria-invalid={Boolean(errors.bairro)}
                {...register("bairro")}
              />
              {errors.bairro && <span className="err">{errors.bairro.message}</span>}
            </div>

            <div className="field">
              <label htmlFor="chk-cidade">
                Cidade <span className="req">*</span>
              </label>
              <input
                id="chk-cidade"
                type="text"
                placeholder="Ex.: João Pessoa"
                aria-invalid={Boolean(errors.cidade)}
                {...register("cidade")}
              />
              {errors.cidade && <span className="err">{errors.cidade.message}</span>}
            </div>
          </div>

          <div className="field">
            <label htmlFor="chk-complemento">Complemento (opcional)</label>
            <input
              id="chk-complemento"
              type="text"
              placeholder="Apartamento, bloco, ponto de referência..."
              {...register("complemento")}
            />
          </div>

          <div className="field">
            <label htmlFor="chk-pagamento">
              Forma de pagamento na entrega <span className="req">*</span>
            </label>
            <select id="chk-pagamento" {...register("formaPagamento")}>
              <option value="pix">PIX</option>
              <option value="cartao">Cartão na entrega</option>
              <option value="dinheiro">Dinheiro na entrega</option>
            </select>
            {errors.formaPagamento && (
              <span className="err">{errors.formaPagamento.message}</span>
            )}
          </div>

          <button
            type="submit"
            disabled={carregando || temItemIndisponivel || (loja ? !loja.ativo : false)}
            className="btn btn-primary btn-lg btn-block"
          >
            {carregando ? "Enviando pedido..." : `Confirmar pedido · ${brl(totais.total)}`}
          </button>
        </form>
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
