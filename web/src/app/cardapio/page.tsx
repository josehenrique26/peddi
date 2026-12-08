"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BarraCarrinhoFlutuante } from "@/components/BarraCarrinhoFlutuante";
import { CardProduto } from "@/components/CardProduto";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { useCardapio } from "@/hooks/useCardapio";
import { agruparPorCategoria, filtrarProdutos } from "@/lib/cardapio";
import { brl } from "@/lib/format";
import { obterLojaPorId } from "@/services/cardapio";
import { useCarrinho } from "@/stores/cart-store";

function ConteudoCardapio() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const slugParam = searchParams.get("empresa") || searchParams.get("loja");

  useEffect(() => {
    if (!slugParam) {
      router.replace("/");
    }
  }, [slugParam, router]);

  if (!slugParam) return null;
  return <ConteudoCardapioLoja slugParam={slugParam} />;
}

function ConteudoCardapioLoja({ slugParam }: { slugParam: string }) {
  const { loja, categorias, produtos, carregando, erro, recarregar } =
    useCardapio(slugParam);

  const lojaCarrinhoId = useCarrinho((state) => state.lojaId);
  const temItensCarrinho = useCarrinho((state) => state.itens.length > 0);
  const carrinhoDeOutraLoja =
    Boolean(loja) && temItensCarrinho && Boolean(lojaCarrinhoId) && lojaCarrinhoId !== loja!.id;

  const { data: outraLoja } = useQuery({
    queryKey: ["loja-carrinho", lojaCarrinhoId],
    queryFn: () => obterLojaPorId(lojaCarrinhoId),
    enabled: carrinhoDeOutraLoja,
  });

  const [categoriaAtiva, setCategoriaAtiva] = useState<string>("todas");
  const [busca, setBusca] = useState<string>("");

  const produtosFiltrados = useMemo(
    () => filtrarProdutos(produtos, { categoriaId: categoriaAtiva, busca }),
    [produtos, categoriaAtiva, busca],
  );

  const secoes = useMemo(
    () => agruparPorCategoria(produtosFiltrados, categorias),
    [produtosFiltrados, categorias],
  );

  const contagemPorCategoria = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const item of produtos) {
      if (item.category_id) {
        mapa.set(item.category_id, (mapa.get(item.category_id) ?? 0) + 1);
      }
    }
    return mapa;
  }, [produtos]);

  function limparFiltros() {
    setCategoriaAtiva("todas");
    setBusca("");
  }

  if (carregando && !loja) {
    return (
      <div className="container shop-main">
        <div className="panel center muted" style={{ padding: "48px 20px" }}>
          Carregando cardápio do estabelecimento...
        </div>
      </div>
    );
  }

  if (erro && !loja) {
    return (
      <div className="container shop-main">
        <EmptyState
          icone="alert"
          titulo="Não foi possível carregar o cardápio"
          descricao="Verifique sua conexão e tente novamente em instantes."
          acao={
            <button type="button" className="btn btn-primary" onClick={recarregar}>
              <Icon name="refresh" size={16} /> Tentar novamente
            </button>
          }
        />
      </div>
    );
  }

  if (!loja) return null;

  const temFiltroAtivo = categoriaAtiva !== "todas" || busca.trim().length > 0;

  return (
    <div className="container shop-main">
      {/* Cabeçalho da Loja */}
      <section className="shop-hero" aria-labelledby="titulo-loja">
        <div className="row hero-row">
          <div
            className="brandmark"
            style={{ background: loja.cor_marca }}
            aria-hidden="true"
          >
            {loja.logo_url ? (
              <img src={loja.logo_url} alt="" />
            ) : (
              <span>{loja.icone_marca}</span>
            )}
          </div>

          <div className="grow">
            <h1 id="titulo-loja">{loja.nome}</h1>
            {loja.descricao && <p className="muted lead-sm">{loja.descricao}</p>}

            <div className="facts">
              <span>
                <Icon name="store" size={16} />
                <span>{loja.tipo_negocio}</span>
              </span>
              {loja.endereco && (
                <span>
                  <Icon name="pin" size={16} />
                  <span>{loja.endereco}</span>
                </span>
              )}
              <span>
                <Icon name="bike" size={16} />
                <span>
                  {loja.taxa_entrega === 0
                    ? "Entrega grátis"
                    : `Entrega fixa ${brl(loja.taxa_entrega)}`}
                </span>
              </span>
              {loja.ativo ? (
                <span className="badge b-green">
                  <Icon name="check" size={13} />
                  <span>Aceitando pedidos</span>
                </span>
              ) : (
                <span className="badge b-red">
                  <Icon name="ban" size={13} />
                  <span>Fechado no momento</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {!loja.ativo && (
        <div className="banner bn-warn" role="status" style={{ marginBottom: 12 }}>
          <Icon name="alert" size={20} />
          <div>
            <strong>{loja.nome}</strong> não está recebendo novos pedidos neste momento. Você
            ainda pode consultar os itens e preços do cardápio abaixo.
          </div>
        </div>
      )}

      {carrinhoDeOutraLoja && (
        <div className="banner bn-warn" role="status" style={{ marginBottom: 12 }}>
          <Icon name="alert" size={20} />
          <div>
            Você tem um carrinho aberto em{" "}
            <strong>{outraLoja?.nome ?? "outro estabelecimento"}</strong>. Cada pedido reúne
            produtos de uma única loja.{" "}
            <Link href="/carrinho" className="linkish">
              Ver carrinho
            </Link>
          </div>
        </div>
      )}

      {/* Barra fixa de busca e abas horizontais de categoria */}
      <div className="menu-tools">
        <div className="toolbar">
          <div className="sbox">
            <label className="sr" htmlFor="busca-cardapio">
              Buscar no cardápio
            </label>
            <Icon name="search" size={18} />
            <input
              id="busca-cardapio"
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome ou ingrediente..."
              autoComplete="off"
            />
          </div>
          {temFiltroAtivo && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={limparFiltros}>
              Limpar filtros
            </button>
          )}
        </div>

        <div className="chips" role="group" aria-label="Filtrar por categoria">
          <button
            type="button"
            className="chip"
            aria-pressed={categoriaAtiva === "todas"}
            onClick={() => setCategoriaAtiva("todas")}
          >
            <span>Todos</span>
            <span className="n">{produtos.length}</span>
          </button>

          {categorias.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className="chip"
              aria-pressed={categoriaAtiva === cat.id}
              onClick={() => setCategoriaAtiva(cat.id)}
            >
              <span>{cat.nome}</span>
              <span className="n">{contagemPorCategoria.get(cat.id) ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Lista de produtos agrupada por categoria */}
      {carregando ? (
        <div className="panel center muted" style={{ padding: "42px 20px", marginTop: 14 }}>
          Atualizando itens do cardápio...
        </div>
      ) : produtos.length === 0 ? (
        <div style={{ marginTop: 16 }}>
          <EmptyState
            icone="book"
            titulo="Cardápio em preparação"
            descricao="Este estabelecimento ainda não cadastrou produtos visíveis no cardápio."
          />
        </div>
      ) : secoes.length === 0 ? (
        <div style={{ marginTop: 16 }}>
          <EmptyState
            icone="search"
            titulo="Nenhum item encontrado"
            descricao="Nenhum produto corresponde à busca ou à categoria selecionada."
            acao={
              <button type="button" className="btn btn-ghost" onClick={limparFiltros}>
                Limpar filtros
              </button>
            }
          />
        </div>
      ) : (
        secoes.map((secao) => (
          <section
            key={secao.id}
            className="cat-sec"
            aria-labelledby={`cat-${secao.id}`}
          >
            <h2 id={`cat-${secao.id}`} className="cat-title">
              {secao.nome}
            </h2>
            <div className="pgrid">
              {secao.produtos.map((produto) => (
                <CardProduto
                  key={produto.id}
                  id={produto.id}
                  lojaId={loja.id}
                  nomeLoja={loja.nome}
                  categoriaNome={secao.nome}
                  nome={produto.nome}
                  descricao={produto.descricao}
                  preco={produto.preco}
                  imagemUrl={produto.imagem_url}
                  emoji={produto.icone_emoji}
                  disponivel={produto.disponivel}
                  lojaAtiva={loja.ativo}
                />
              ))}
            </div>
          </section>
        ))
      )}

      <BarraCarrinhoFlutuante lojaAtualId={loja.id} />
    </div>
  );
}

// /cardapio lista lojas; ?empresa=slug ou ?loja=slug abre o cardápio daquela loja.
export default function CardapioPage() {
  return (
    <Suspense
      fallback={
        <div className="container shop-main">
          <div className="panel center muted" style={{ padding: "48px 20px" }}>
            Carregando cardápio...
          </div>
        </div>
      }
    >
      <ConteudoCardapio />
    </Suspense>
  );
}
