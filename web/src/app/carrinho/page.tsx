"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import {
  apenasDigitos,
  brl,
  formatarCep,
  formatarTelefone,
  plural,
} from "@/lib/format";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  checkoutSchema,
  type CheckoutFormData,
  OPCOES_PAGAMENTO,
} from "@/schemas/address";
import { listarProdutosDaLoja, obterLojaPorId } from "@/services/cardapio";
import {
  criarPedidoCliente,
  ErroSessaoExigida,
  obterSessaoCliente,
} from "@/services/pedidos";
import { consultarViaCep } from "@/services/viacep";
import { useCarrinho } from "@/stores/cart-store";

const CHAVE_RASCUNHO_CHECKOUT = "peddi-rascunho-checkout";

// Rota: /carrinho — Resumo completo do carrinho + checkout validado e criação do pedido
export default function CarrinhoPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { avisar } = useToast();

  const lojaId = useCarrinho((state) => state.lojaId);
  const itens = useCarrinho((state) => state.itens);
  const atualizarQuantidade = useCarrinho((state) => state.atualizarQuantidade);
  const definirObservacao = useCarrinho((state) => state.definirObservacao);
  const removerItem = useCarrinho((state) => state.removerItem);
  const limparCarrinho = useCarrinho((state) => state.limparCarrinho);

  const [buscandoCep, setBuscandoCep] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string>("");
  const [confirmarLimpeza, setConfirmarLimpeza] = useState(false);
  const ultimoCepConsultadoRef = useRef<string>("");
  const preencheuPerfilRef = useRef(false);

  const { data: sessao } = useQuery({
    queryKey: ["sessao-cliente-checkout"],
    queryFn: obterSessaoCliente,
  });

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
    getValues,
    setFocus,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutSchema),
    mode: "onTouched",
    defaultValues: {
      nome: "",
      telefone: "",
      cep: "",
      logradouro: "",
      numero: "",
      bairro: "",
      cidade: "",
      complemento: "",
      formaPagamento: "pix",
    },
  });

  // Restaura eventual rascunho salvo antes de redirecionar para /login e pré-preenche nome/telefone do perfil
  useEffect(() => {
    try {
      const rascunhoStr = window.sessionStorage.getItem(CHAVE_RASCUNHO_CHECKOUT);
      if (rascunhoStr) {
        const rascunho = JSON.parse(rascunhoStr) as Partial<CheckoutFormData>;
        for (const [campo, valor] of Object.entries(rascunho)) {
          if (typeof valor === "string" && valor) {
            setValue(campo as keyof CheckoutFormData, valor);
          }
        }
        window.sessionStorage.removeItem(CHAVE_RASCUNHO_CHECKOUT);
      }
    } catch {
      // Ignora caso sessionStorage esteja indisponível
    }
  }, [setValue]);

  useEffect(() => {
    if (!sessao?.autenticado || preencheuPerfilRef.current) return;
    preencheuPerfilRef.current = true;

    if (sessao.nome && !getValues("nome")) {
      setValue("nome", sessao.nome);
    }
    if (sessao.telefone && !getValues("telefone")) {
      setValue("telefone", sessao.telefone);
    }
  }, [sessao, getValues, setValue]);

  async function buscarCep(cepDigitado: string, forcar = false) {
    const digitos = apenasDigitos(cepDigitado);
    if (digitos.length < 8) {
      if (forcar) {
        setError("cep", {
          type: "manual",
          message: "Digite os 8 números do CEP para consultar.",
        });
      }
      return;
    }

    if (!forcar && ultimoCepConsultadoRef.current === digitos) {
      return;
    }
    ultimoCepConsultadoRef.current = digitos;

    setBuscandoCep(true);
    clearErrors("cep");
    const resultado = await consultarViaCep(digitos);
    setBuscandoCep(false);

    if (!resultado.ok) {
      setError("cep", { type: "manual", message: resultado.erro });
      return;
    }

    if (resultado.logradouro) {
      setValue("logradouro", resultado.logradouro, {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
    if (resultado.bairro) {
      setValue("bairro", resultado.bairro, {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
    if (resultado.cidade) {
      setValue("cidade", resultado.cidade, {
        shouldValidate: true,
        shouldDirty: true,
      });
    }

    avisar(`Endereço localizado: ${resultado.cidade} - ${resultado.uf}.`, "info");
    setFocus(resultado.logradouro ? "numero" : "logradouro");
  }

  function redirecionarParaLoginSalvandoRascunho() {
    try {
      window.sessionStorage.setItem(
        CHAVE_RASCUNHO_CHECKOUT,
        JSON.stringify(getValues()),
      );
    } catch {
      // Continua mesmo sem sessionStorage
    }
    avisar("Entre na sua conta para finalizar o pedido.", "info");
    router.push("/login?redirectTo=/carrinho");
  }

  const criarPedidoMutation = useMutation({
    mutationFn: (dados: CheckoutFormData) =>
      criarPedidoCliente({
        lojaId: loja?.id ?? lojaId,
        itens,
        dados,
        totais,
      }),
    onSuccess: (pedido) => {
      limparCarrinho();
      queryClient.invalidateQueries({ queryKey: ["meus-pedidos"] });
      avisar(`Pedido ${pedido.codigoCurto} enviado com sucesso!`);
      router.push(`/pedidos/${pedido.id}?novo=1`);
    },
    onError: (err: unknown) => {
      if (err instanceof ErroSessaoExigida) {
        redirecionarParaLoginSalvandoRascunho();
        return;
      }
      const msg =
        err instanceof Error
          ? err.message
          : "Não foi possível registrar o pedido agora. Tente novamente.";
      setErroEnvio(msg);
      avisar(msg, "err");
    },
  });

  function onSubmit(dados: CheckoutFormData) {
    setErroEnvio("");

    if (isSupabaseConfigured && sessao && !sessao.autenticado) {
      redirecionarParaLoginSalvandoRascunho();
      return;
    }

    criarPedidoMutation.mutate(dados);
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

  const enviando = criarPedidoMutation.isPending;
  const requerLogin = isSupabaseConfigured && sessao !== undefined && !sessao.autenticado;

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

          {requerLogin && (
            <div className="banner bn-info" role="status" style={{ marginBottom: 14 }}>
              <Icon name="key" size={18} />
              <div>
                Entre na sua conta para finalizar o pedido. Seus itens e endereço preenchido
                serão mantidos.{" "}
                <button
                  type="button"
                  className="linkish"
                  onClick={redirecionarParaLoginSalvandoRascunho}
                >
                  Entrar agora
                </button>
              </div>
            </div>
          )}

          {erroEnvio && (
            <div className="banner bn-err" role="alert" style={{ marginBottom: 14 }}>
              <Icon name="alert" size={18} />
              <div>{erroEnvio}</div>
            </div>
          )}

          <div className="field">
            <label htmlFor="chk-nome">
              Seu nome <span className="req">*</span>
            </label>
            <input
              id="chk-nome"
              type="text"
              autoComplete="name"
              placeholder="Ex.: Maria Silva"
              aria-invalid={Boolean(errors.nome)}
              aria-describedby={errors.nome ? "err-nome" : undefined}
              {...register("nome")}
            />
            {errors.nome && (
              <span id="err-nome" className="err" role="alert">
                {errors.nome.message}
              </span>
            )}
          </div>

          <div className="two">
            <div className="field">
              <label htmlFor="chk-telefone">
                Telefone <span className="req">*</span>
              </label>
              <input
                id="chk-telefone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(83) 99999-9999"
                aria-invalid={Boolean(errors.telefone)}
                aria-describedby={errors.telefone ? "err-telefone" : undefined}
                {...register("telefone", {
                  onChange: (e) => {
                    e.target.value = formatarTelefone(e.target.value);
                  },
                })}
              />
              {errors.telefone && (
                <span id="err-telefone" className="err" role="alert">
                  {errors.telefone.message}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="chk-cep">
                CEP <span className="req">*</span>
              </label>
              <div className="cep-row">
                <input
                  id="chk-cep"
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="58000-000"
                  aria-invalid={Boolean(errors.cep)}
                  aria-describedby={errors.cep ? "err-cep" : buscandoCep ? "hint-cep" : undefined}
                  {...register("cep", {
                    onChange: (e) => {
                      const mascarado = formatarCep(e.target.value);
                      e.target.value = mascarado;
                      if (apenasDigitos(mascarado).length === 8) {
                        buscarCep(mascarado);
                      }
                    },
                  })}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={buscandoCep}
                  onClick={() => buscarCep(getValues("cep"), true)}
                  style={{ minHeight: 44 }}
                >
                  {buscandoCep ? "..." : "Buscar"}
                </button>
              </div>
              {buscandoCep && (
                <span id="hint-cep" className="hint" role="status">
                  Consultando CEP no ViaCEP...
                </span>
              )}
              {errors.cep && (
                <span id="err-cep" className="err" role="alert">
                  {errors.cep.message}
                </span>
              )}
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
                autoComplete="address-line1"
                placeholder="Ex.: Rua das Oliveiras"
                aria-invalid={Boolean(errors.logradouro)}
                aria-describedby={errors.logradouro ? "err-logradouro" : undefined}
                {...register("logradouro")}
              />
              {errors.logradouro && (
                <span id="err-logradouro" className="err" role="alert">
                  {errors.logradouro.message}
                </span>
              )}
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
                aria-describedby={errors.numero ? "err-numero" : undefined}
                {...register("numero")}
              />
              {errors.numero && (
                <span id="err-numero" className="err" role="alert">
                  {errors.numero.message}
                </span>
              )}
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
                aria-describedby={errors.bairro ? "err-bairro" : undefined}
                {...register("bairro")}
              />
              {errors.bairro && (
                <span id="err-bairro" className="err" role="alert">
                  {errors.bairro.message}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="chk-cidade">
                Cidade <span className="req">*</span>
              </label>
              <input
                id="chk-cidade"
                type="text"
                autoComplete="address-level2"
                placeholder="Ex.: João Pessoa"
                aria-invalid={Boolean(errors.cidade)}
                aria-describedby={errors.cidade ? "err-cidade" : undefined}
                {...register("cidade")}
              />
              {errors.cidade && (
                <span id="err-cidade" className="err" role="alert">
                  {errors.cidade.message}
                </span>
              )}
            </div>
          </div>

          <div className="field">
            <label htmlFor="chk-complemento">Complemento (opcional)</label>
            <input
              id="chk-complemento"
              type="text"
              placeholder="Apartamento, bloco, ponto de referência..."
              aria-invalid={Boolean(errors.complemento)}
              aria-describedby={errors.complemento ? "err-complemento" : undefined}
              {...register("complemento")}
            />
            {errors.complemento && (
              <span id="err-complemento" className="err" role="alert">
                {errors.complemento.message}
              </span>
            )}
          </div>

          <fieldset
            className="field"
            style={{ border: 0, padding: 0, minWidth: 0 }}
            aria-describedby={errors.formaPagamento ? "err-pagamento" : undefined}
          >
            <legend className="lbl" style={{ marginBottom: 6 }}>
              Forma de pagamento <span className="req">*</span>
            </legend>
            <div className="radio-cards">
              {OPCOES_PAGAMENTO.map((opcao) => (
                <label key={opcao.valor} className="rc">
                  <input
                    type="radio"
                    value={opcao.valor}
                    {...register("formaPagamento")}
                  />
                  <div>
                    <div className="strong">{opcao.rotulo}</div>
                    <div className="muted small">{opcao.detalhe}</div>
                  </div>
                </label>
              ))}
            </div>
            {errors.formaPagamento && (
              <span id="err-pagamento" className="err" role="alert">
                {errors.formaPagamento.message}
              </span>
            )}
          </fieldset>

          <button
            type="submit"
            disabled={enviando || temItemIndisponivel || (loja ? !loja.ativo : false)}
            className="btn btn-primary btn-lg btn-block"
          >
            {enviando
              ? "Enviando pedido..."
              : requerLogin
                ? `Entrar e finalizar · ${brl(totais.total)}`
                : `Confirmar pedido · ${brl(totais.total)}`}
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
