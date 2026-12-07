"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { brl } from "@/lib/format";
import { listarLojasPublicas } from "@/services/cardapio";

function MarcaLoja({
  nome,
  logoUrl,
  icone,
}: {
  nome: string;
  logoUrl: string | null;
  icone: string;
}) {
  const [falhouImagem, setFalhouImagem] = useState(false);

  useEffect(() => {
    setFalhouImagem(false);
  }, [logoUrl]);

  if (logoUrl && !falhouImagem) {
    return (
      // biome-ignore lint/performance/noImgElement: URLs públicas do Supabase podem usar hosts diferentes.
      <img
        className="em"
        src={logoUrl}
        alt={`Logomarca de ${nome}`}
        onError={() => setFalhouImagem(true)}
      />
    );
  }

  return (
    <span className="em" aria-hidden="true">
      {icone || "🍽️"}
    </span>
  );
}

export function DiretorioLojas() {
  const [busca, setBusca] = useState("");
  const [categoriaAtiva, setCategoriaAtiva] = useState("todas");
  const {
    data: lojas = [],
    error,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["diretorio-lojas"],
    queryFn: listarLojasPublicas,
  });

  const categorias = useMemo(
    () => [...new Set(lojas.map((loja) => loja.tipo_negocio))],
    [lojas],
  );
  const lojasFiltradas = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase();
    return lojas
      .filter((loja) => {
        if (
          categoriaAtiva !== "todas" &&
          loja.tipo_negocio !== categoriaAtiva
        ) {
          return false;
        }
        return (
          !termo ||
          [loja.nome, loja.tipo_negocio, loja.descricao].some((valor) =>
            valor.toLocaleLowerCase().includes(termo),
          )
        );
      })
      .sort((a, b) => Number(b.ativo) - Number(a.ativo));
  }, [busca, categoriaAtiva, lojas]);

  return (
    <div className="container shop-main">
      <section className="shop-hero">
        <h1>Lojas disponíveis</h1>
        <p className="muted lead-sm">
          Escolha uma loja para conferir o cardápio e fazer seu pedido.
        </p>
      </section>

      <div className="menu-tools">
        <div className="toolbar">
          <div className="sbox">
            <label className="sr" htmlFor="busca-lojas">
              Buscar lojas
            </label>
            <Icon name="search" size={18} />
            <input
              id="busca-lojas"
              type="search"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar por loja ou tipo de comida..."
              autoComplete="off"
            />
          </div>
        </div>

        <div className="chips" role="group" aria-label="Filtrar por categoria">
          <button
            type="button"
            className="chip"
            aria-pressed={categoriaAtiva === "todas"}
            onClick={() => setCategoriaAtiva("todas")}
          >
            Todas
            <span className="n">{lojas.length}</span>
          </button>
          {categorias.map((categoria) => {
            const quantidade = lojas.filter(
              (loja) => loja.tipo_negocio === categoria,
            ).length;
            return (
              <button
                key={categoria}
                type="button"
                className="chip"
                aria-pressed={categoriaAtiva === categoria}
                onClick={() => setCategoriaAtiva(categoria)}
              >
                {categoria}
                <span className="n">{quantidade}</span>
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="panel center muted" role="status" style={{ padding: 32 }}>
          Carregando lojas...
        </div>
      ) : error ? (
        <EmptyState
          icone="alert"
          titulo="Não foi possível carregar as lojas"
          descricao="Verifique sua conexão e tente novamente."
          acao={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void refetch()}
            >
              <Icon name="refresh" size={16} /> Tentar novamente
            </button>
          }
        />
      ) : lojasFiltradas.length > 0 ? (
        <div className="rgrid">
          {lojasFiltradas.map((loja) => (
            <Link
              key={loja.id}
              className={`scard ${loja.ativo ? "" : "off"}`.trim()}
              href={`/cardapio?empresa=${encodeURIComponent(loja.slug)}`}
            >
              <div
                className="top"
                style={{
                  background: loja.cor_marca,
                  color: "var(--ink)",
                }}
              >
                <MarcaLoja
                  nome={loja.nome}
                  logoUrl={loja.logo_url}
                  icone={loja.icone_marca || "🍽️"}
                />
                <div>
                  <h3>{loja.nome}</h3>
                  <span className="cat2">
                    {loja.tipo_negocio}
                    {loja.ativo ? "" : " · fechada"}
                  </span>
                </div>
              </div>
              <div className="cut" />
              <div className="bot">
                <span>{loja.ativo ? "Aberta" : "Fechada"}</span>
                <span className="fee">
                  {loja.taxa_entrega > 0
                    ? `Entrega ${brl(loja.taxa_entrega)}`
                    : "Entrega grátis"}
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          icone="search"
          titulo={lojas.length ? "Nenhuma loja encontrada" : "Nenhuma loja disponível"}
          descricao={
            lojas.length
              ? "Tente mudar a busca ou a categoria."
              : "Ainda não há estabelecimentos cadastrados."
          }
          acao={
            lojas.length ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setBusca("");
                  setCategoriaAtiva("todas");
                }}
              >
                Limpar filtros
              </button>
            ) : null
          }
        />
      )}
    </div>
  );
}
