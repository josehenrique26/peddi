"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { useAdminShell } from "@/components/AdminShellContext";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { ImageUpload } from "@/components/ImageUpload";
import { ProductImage } from "@/components/ProductImage";
import { useToast } from "@/components/ToastProvider";
import { useCategories } from "@/hooks/useCategories";
import { useProducts } from "@/hooks/useProducts";
import { brl, precoParaCampo } from "@/lib/format";
import {
  categoriaSchema,
  produtoFormSchema,
  produtoSchema,
} from "@/lib/schemas";
import { type EstablishmentRecord, obterEmpresaAtual } from "@/lib/supabase";
import type {
  AdminCategoryRecord,
  AdminProductPayload,
  AdminProductRecord,
} from "@/services/admin-catalog";
import {
  enviarImagemCatalogo,
  removerImagemCatalogo,
} from "@/services/catalog-storage";

type ProdutoFormInput = z.infer<typeof produtoFormSchema>;
type ProdutoFormData = z.output<typeof produtoSchema>;
type CategoriaFormData = z.infer<typeof categoriaSchema>;

type Confirmacao =
  | { tipo: "produto"; item: AdminProductRecord }
  | { tipo: "categoria"; item: AdminCategoryRecord }
  | null;

const VALORES_INICIAIS_PRODUTO: ProdutoFormInput = {
  nome: "",
  descricao: "",
  preco: "",
  categoryId: "",
  disponivel: true,
};

export default function AdminProductsPage() {
  const { avisar } = useToast();
  const { abrirMenuMovel } = useAdminShell();
  const [modalProdutoAberto, setModalProdutoAberto] = useState(false);
  const [produtoEmEdicao, setProdutoEmEdicao] =
    useState<AdminProductRecord | null>(null);
  const [categoriaEmEdicao, setCategoriaEmEdicao] =
    useState<AdminCategoryRecord | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao>(null);
  const [imagemArquivo, setImagemArquivo] = useState<File | null>(null);
  const [imagemRemovida, setImagemRemovida] = useState(false);

  const empresaQuery = useQuery<EstablishmentRecord>({
    queryKey: ["empresa-atual"],
    queryFn: obterEmpresaAtual,
  });
  const establishmentId = empresaQuery.data?.id;
  const produtosQuery = useProducts(establishmentId);
  const categoriasQuery = useCategories(establishmentId);
  const produtos = produtosQuery.data ?? [];
  const categorias = categoriasQuery.data ?? [];

  const {
    register: registerProduto,
    handleSubmit: handleSubmitProduto,
    reset: resetProduto,
    setFocus: setFocusProduto,
    formState: { errors: errosProduto },
  } = useForm<ProdutoFormInput>({
    resolver: zodResolver(produtoFormSchema),
    defaultValues: VALORES_INICIAIS_PRODUTO,
  });

  const {
    register: registerCategoria,
    handleSubmit: handleSubmitCategoria,
    reset: resetCategoria,
    formState: { errors: errosCategoria },
  } = useForm<CategoriaFormData>({
    resolver: zodResolver(categoriaSchema),
    defaultValues: { nome: "" },
  });

  const fecharModalProduto = useCallback(() => {
    setModalProdutoAberto(false);
    setProdutoEmEdicao(null);
    setImagemArquivo(null);
    setImagemRemovida(false);
    resetProduto(VALORES_INICIAIS_PRODUTO);
  }, [resetProduto]);

  useEffect(() => {
    if (!modalProdutoAberto) return;
    setFocusProduto("nome");
    const fecharComEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !produtosQuery.salvar.isPending) {
        fecharModalProduto();
      }
    };
    window.addEventListener("keydown", fecharComEscape);
    return () => window.removeEventListener("keydown", fecharComEscape);
  }, [
    fecharModalProduto,
    modalProdutoAberto,
    produtosQuery.salvar.isPending,
    setFocusProduto,
  ]);

  useEffect(() => {
    if (categoriaEmEdicao) {
      resetCategoria({ nome: categoriaEmEdicao.nome });
    } else {
      resetCategoria({ nome: "" });
    }
  }, [categoriaEmEdicao, resetCategoria]);

  const gruposProdutos = useMemo(() => {
    const grupos = categorias.map((categoria) => ({
      categoria,
      produtos: produtos.filter(
        (produto) => produto.category_id === categoria.id,
      ),
    }));
    const categoriasId = new Set(categorias.map((categoria) => categoria.id));
    const semCategoria = produtos.filter(
      (produto) =>
        !produto.category_id || !categoriasId.has(produto.category_id),
    );
    if (semCategoria.length) {
      grupos.push({
        categoria: {
          id: "sem-categoria",
          establishment_id: establishmentId ?? "",
          nome: "Sem categoria",
        },
        produtos: semCategoria,
      });
    }
    return grupos;
  }, [categorias, establishmentId, produtos]);

  function abrirNovoProduto() {
    setProdutoEmEdicao(null);
    setImagemArquivo(null);
    setImagemRemovida(false);
    resetProduto(VALORES_INICIAIS_PRODUTO);
    setModalProdutoAberto(true);
  }

  function abrirEdicaoProduto(produto: AdminProductRecord) {
    setProdutoEmEdicao(produto);
    setImagemArquivo(null);
    setImagemRemovida(false);
    resetProduto({
      nome: produto.nome,
      descricao: produto.descricao,
      preco: precoParaCampo(produto.preco),
      categoryId: produto.category_id ?? "",
      disponivel: produto.disponivel,
    });
    setModalProdutoAberto(true);
  }

  async function salvarProduto(dados: ProdutoFormData) {
    if (!establishmentId) {
      avisar("Não foi possível identificar o estabelecimento.", "err");
      return;
    }

    const imagemAnterior = produtoEmEdicao?.imagem_url ?? null;
    let imagemNovaEnviada: string | null = null;
    let imagemUrl = imagemAnterior;
    try {
      if (imagemArquivo) {
        imagemNovaEnviada = await enviarImagemCatalogo(
          "products",
          establishmentId,
          imagemArquivo,
        );
        imagemUrl = imagemNovaEnviada;
      } else if (imagemRemovida) {
        imagemUrl = null;
      }

      const payload: AdminProductPayload = {
        ...dados,
        imagem_url: imagemUrl,
        icone_emoji: produtoEmEdicao?.icone_emoji || "🍕",
      };
      await produtosQuery.salvar.mutateAsync({
        payload,
        productId: produtoEmEdicao?.id,
      });
      let avisoLimpeza: string | null = null;
      if (imagemAnterior && imagemAnterior !== imagemUrl) {
        try {
          await removerImagemCatalogo(
            "products",
            establishmentId,
            imagemAnterior,
          );
        } catch {
          avisoLimpeza =
            "Produto salvo, mas a imagem anterior não pôde ser removida do Storage.";
        }
      }
      avisar(
        avisoLimpeza ||
          (produtoEmEdicao ? "Produto atualizado." : "Produto cadastrado."),
        avisoLimpeza ? "info" : "ok",
      );
      fecharModalProduto();
    } catch (error) {
      if (imagemNovaEnviada) {
        try {
          await removerImagemCatalogo(
            "products",
            establishmentId,
            imagemNovaEnviada,
          );
        } catch {
          avisar(
            "Não foi possível salvar o produto e a imagem enviada precisa ser removida no Storage.",
            "err",
          );
          return;
        }
      }
      avisar(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar o produto.",
        "err",
      );
    }
  }

  async function salvarCategoria(dados: CategoriaFormData) {
    if (!establishmentId) {
      avisar("Não foi possível identificar o estabelecimento.", "err");
      return;
    }
    try {
      await categoriasQuery.salvar.mutateAsync({
        nome: dados.nome,
        categoryId: categoriaEmEdicao?.id,
      });
      avisar(categoriaEmEdicao ? "Categoria atualizada." : "Categoria criada.");
      setCategoriaEmEdicao(null);
    } catch (error) {
      avisar(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar a categoria.",
        "err",
      );
    }
  }

  async function excluirSelecionado() {
    if (!confirmacao || !establishmentId) return;
    try {
      if (confirmacao.tipo === "produto") {
        await produtosQuery.excluir.mutateAsync(confirmacao.item.id);
        if (confirmacao.item.imagem_url) {
          try {
            await removerImagemCatalogo(
              "products",
              establishmentId,
              confirmacao.item.imagem_url,
            );
            avisar("Produto excluído.");
          } catch {
            avisar(
              "Produto excluído, mas a imagem não pôde ser removida do Storage.",
              "info",
            );
          }
        } else {
          avisar("Produto excluído.");
        }
      } else {
        await categoriasQuery.excluir.mutateAsync(confirmacao.item.id);
        avisar("Categoria excluída.");
      }
    } catch (error) {
      avisar(
        error instanceof Error ? error.message : "Não foi possível excluir.",
        "err",
      );
    } finally {
      setConfirmacao(null);
    }
  }

  async function alternarDisponibilidade(produto: AdminProductRecord) {
    try {
      await produtosQuery.alterarDisponibilidade.mutateAsync({
        productId: produto.id,
        disponivel: !produto.disponivel,
      });
      avisar(produto.disponivel ? "Produto pausado." : "Produto ativado.");
    } catch (error) {
      avisar(
        error instanceof Error
          ? error.message
          : "Não foi possível alterar a disponibilidade.",
        "err",
      );
    }
  }

  const erroCarregamento =
    empresaQuery.error || produtosQuery.error || categoriasQuery.error;
  const carregando =
    empresaQuery.isLoading ||
    (Boolean(establishmentId) &&
      (produtosQuery.isLoading || categoriasQuery.isLoading));

  return (
    <>
      <div className="adm-top">
        <button
          className="icon-btn burger"
          type="button"
          aria-label="Abrir menu"
          onClick={abrirMenuMovel}
        >
          <Icon name="menu" size={20} />
        </button>
        <h1 className="grow">Gerenciar cardápio</h1>
      </div>

      <div className="stack">
        <section className="panel" aria-labelledby="titulo-categorias">
          <div
            className="row"
            style={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <div>
              <h3 id="titulo-categorias">Categorias</h3>
              <p className="muted small">
                Organize os produtos por seção do cardápio.
              </p>
            </div>
          </div>
          <form
            className="row"
            onSubmit={handleSubmitCategoria(salvarCategoria)}
            noValidate
          >
            <div className="field grow">
              <label htmlFor="categoria-nome">
                {categoriaEmEdicao ? "Editar categoria" : "Nova categoria"}
              </label>
              <input
                id="categoria-nome"
                type="text"
                maxLength={60}
                aria-invalid={Boolean(errosCategoria.nome)}
                aria-describedby="erro-categoria-nome"
                {...registerCategoria("nome")}
              />
              {errosCategoria.nome ? (
                <p className="err" id="erro-categoria-nome" role="alert">
                  {errosCategoria.nome.message}
                </p>
              ) : null}
            </div>
            <div className="row">
              <button
                className="btn btn-primary"
                type="submit"
                disabled={categoriasQuery.salvar.isPending}
              >
                {categoriasQuery.salvar.isPending
                  ? "Salvando..."
                  : categoriaEmEdicao
                    ? "Salvar categoria"
                    : "Criar categoria"}
              </button>
              {categoriaEmEdicao ? (
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => setCategoriaEmEdicao(null)}
                >
                  Cancelar edição
                </button>
              ) : null}
            </div>
          </form>

          {categoriasQuery.isLoading ? (
            <p className="muted" role="status">
              Carregando categorias...
            </p>
          ) : categorias.length ? (
            <ul className="stack" aria-label="Categorias cadastradas">
              {categorias.map((categoria) => (
                <li
                  className="row"
                  key={categoria.id}
                  style={{
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span>{categoria.nome}</span>
                  <span className="row">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setCategoriaEmEdicao(categoria)}
                      aria-label={`Editar categoria ${categoria.nome}`}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() =>
                        setConfirmacao({ tipo: "categoria", item: categoria })
                      }
                      aria-label={`Excluir categoria ${categoria.nome}`}
                    >
                      Excluir
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">Nenhuma categoria cadastrada.</p>
          )}
        </section>

        <section className="panel" aria-labelledby="titulo-produtos">
          <div
            className="row"
            style={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <div>
              <h3 id="titulo-produtos">Produtos</h3>
              <p className="muted small">
                Preços armazenados em centavos e exibidos em reais.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={abrirNovoProduto}
              disabled={!categorias.length}
            >
              + Novo produto
            </button>
          </div>

          {carregando ? (
            <p className="muted" role="status">
              Carregando cardápio...
            </p>
          ) : erroCarregamento ? (
            <div className="banner bn-danger" role="alert">
              <Icon name="alert" size={20} />
              <span>
                {erroCarregamento instanceof Error
                  ? erroCarregamento.message
                  : "Não foi possível carregar o cardápio."}
              </span>
            </div>
          ) : !produtos.length ? (
            <EmptyState
              icone="book"
              titulo="Seu cardápio ainda está vazio"
              descricao={
                categorias.length
                  ? "Cadastre o primeiro produto para começar."
                  : "Crie uma categoria antes de cadastrar produtos."
              }
              acao={
                categorias.length ? (
                  <button
                    className="btn btn-primary"
                    type="button"
                    onClick={abrirNovoProduto}
                  >
                    Cadastrar produto
                  </button>
                ) : null
              }
            />
          ) : (
            <div className="stack">
              {gruposProdutos.map(
                ({ categoria, produtos: produtosDoGrupo }) => (
                  <section
                    key={categoria.id}
                    aria-labelledby={`categoria-${categoria.id}`}
                  >
                    <h4
                      id={`categoria-${categoria.id}`}
                      className="strong"
                      style={{ marginBottom: 10 }}
                    >
                      {categoria.nome}
                    </h4>
                    {produtosDoGrupo.length ? (
                      <div className="stack">
                        {produtosDoGrupo.map((produto) => (
                          <article
                            key={produto.id}
                            className="panel"
                            style={{
                              display: "flex",
                              gap: 16,
                              alignItems: "center",
                            }}
                          >
                            <ProductImage
                              nome={produto.nome}
                              imagemUrl={produto.imagem_url}
                              emoji={produto.icone_emoji}
                              tamanho="sm"
                            />
                            <div className="grow">
                              <strong>{produto.nome}</strong>
                              <p className="muted small">
                                {produto.descricao || "Sem descrição."}
                              </p>
                              <strong>{brl(produto.preco)}</strong>
                            </div>
                            <span
                              className={`badge ${produto.disponivel ? "b-green" : "b-red"}`}
                            >
                              {produto.disponivel ? "Ativo" : "Inativo"}
                            </span>
                            <div className="row">
                              <button
                                className="btn btn-ghost btn-sm"
                                type="button"
                                onClick={() => abrirEdicaoProduto(produto)}
                              >
                                Editar
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                type="button"
                                disabled={
                                  produtosQuery.alterarDisponibilidade.isPending
                                }
                                onClick={() =>
                                  void alternarDisponibilidade(produto)
                                }
                              >
                                {produto.disponivel ? "Pausar" : "Ativar"}
                              </button>
                              <button
                                className="btn btn-danger btn-sm"
                                type="button"
                                onClick={() =>
                                  setConfirmacao({
                                    tipo: "produto",
                                    item: produto,
                                  })
                                }
                              >
                                Excluir
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="muted small">
                        Nenhum produto nesta categoria.
                      </p>
                    )}
                  </section>
                ),
              )}
            </div>
          )}
        </section>
      </div>

      {modalProdutoAberto ? (
        <div className="modal-backdrop">
          <section
            className="modal-box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-produto"
          >
            <div className="m-hd">
              <h2 id="titulo-modal-produto">
                {produtoEmEdicao ? "Editar produto" : "Novo produto"}
              </h2>
            </div>
            <form
              className="stack modal-product-form"
              onSubmit={handleSubmitProduto((dados) =>
                salvarProduto(produtoSchema.parse(dados)),
              )}
              noValidate
            >
              <div className="m-bd stack">
                <div className="field">
                  <label htmlFor="produto-nome">Nome</label>
                  <input
                    id="produto-nome"
                    type="text"
                    maxLength={100}
                    aria-required="true"
                    aria-invalid={Boolean(errosProduto.nome)}
                    aria-describedby="erro-produto-nome"
                    {...registerProduto("nome")}
                  />
                  {errosProduto.nome ? (
                    <p className="err" id="erro-produto-nome" role="alert">
                      {errosProduto.nome.message}
                    </p>
                  ) : null}
                </div>
                <div className="field">
                  <label htmlFor="produto-descricao">Descrição</label>
                  <textarea
                    id="produto-descricao"
                    maxLength={500}
                    {...registerProduto("descricao")}
                  />
                  {errosProduto.descricao ? (
                    <p className="err" role="alert">
                      {errosProduto.descricao.message}
                    </p>
                  ) : null}
                </div>
                <div className="field">
                  <label htmlFor="produto-categoria">Categoria</label>
                  <select
                    id="produto-categoria"
                    aria-required="true"
                    aria-invalid={Boolean(errosProduto.categoryId)}
                    aria-describedby="erro-produto-categoria"
                    {...registerProduto("categoryId")}
                  >
                    <option value="">Selecione uma categoria...</option>
                    {categorias.map((categoria) => (
                      <option key={categoria.id} value={categoria.id}>
                        {categoria.nome}
                      </option>
                    ))}
                  </select>
                  {errosProduto.categoryId ? (
                    <p className="err" id="erro-produto-categoria" role="alert">
                      {errosProduto.categoryId.message}
                    </p>
                  ) : null}
                </div>
                <div className="field">
                  <label htmlFor="produto-preco">Preço (R$)</label>
                  <input
                    id="produto-preco"
                    type="text"
                    inputMode="decimal"
                    placeholder="45,90"
                    aria-required="true"
                    aria-invalid={Boolean(errosProduto.preco)}
                    aria-describedby="erro-produto-preco"
                    {...registerProduto("preco")}
                  />
                  {errosProduto.preco ? (
                    <p className="err" id="erro-produto-preco" role="alert">
                      {errosProduto.preco.message}
                    </p>
                  ) : null}
                </div>
                <ImageUpload
                  id="imagem-produto"
                  label="Foto do produto"
                  imageUrl={
                    imagemRemovida
                      ? null
                      : (produtoEmEdicao?.imagem_url ?? null)
                  }
                  selectedFile={imagemArquivo}
                  placeholder={
                    <ProductImage
                      nome={produtoEmEdicao?.nome || "Produto"}
                      emoji={produtoEmEdicao?.icone_emoji}
                      tamanho="sm"
                    />
                  }
                  onSelect={(file) => {
                    setImagemArquivo(file);
                    if (file) setImagemRemovida(false);
                  }}
                  onDiscardSelection={() => setImagemArquivo(null)}
                  onRemoveImage={() => {
                    setImagemArquivo(null);
                    setImagemRemovida(true);
                  }}
                />
                <label className="rc">
                  <input type="checkbox" {...registerProduto("disponivel")} />
                  <span>
                    <strong>Produto disponível</strong>
                  </span>
                </label>
              </div>
              <div className="m-ft">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={produtosQuery.salvar.isPending}
                  onClick={fecharModalProduto}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={produtosQuery.salvar.isPending}
                >
                  {produtosQuery.salvar.isPending
                    ? "Salvando..."
                    : produtoEmEdicao
                      ? "Salvar alterações"
                      : "Cadastrar produto"}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {confirmacao ? (
        <ConfirmDialog
          aberto
          titulo={
            confirmacao.tipo === "produto"
              ? "Excluir produto?"
              : "Excluir categoria?"
          }
          descricao={
            confirmacao.tipo === "produto"
              ? "O produto será removido do cardápio. Os itens de pedidos anteriores preservam os dados históricos."
              : "A categoria só pode ser excluída quando não houver produtos associados."
          }
          textoConfirmar="Excluir"
          perigo
          carregando={
            produtosQuery.excluir.isPending || categoriasQuery.excluir.isPending
          }
          aoCancelar={() => setConfirmacao(null)}
          aoConfirmar={() => void excluirSelecionado()}
        />
      ) : null}
    </>
  );
}
