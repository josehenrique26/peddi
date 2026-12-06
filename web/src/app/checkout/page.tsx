"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AuthGate } from "@/components/AuthGate";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { TotalsBox } from "@/components/TotalsBox";
import { calcularTotais, totalDaLinha } from "@/lib/carrinho";
import {
  apenasDigitos,
  brl,
  formatarCep,
  formatarTelefone,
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

// Rota: /checkout — Dados do cliente, endereço com ViaCEP, forma de pagamento e confirmação do pedido
export default function CheckoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { avisar } = useToast();

  const lojaId = useCarrinho((state) => state.lojaId);
  const itens = useCarrinho((state) => state.itens);
  const limparCarrinho = useCarrinho((state) => state.limparCarrinho);

  const [buscandoCep, setBuscandoCep] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string>("");
  const ultimoCepConsultadoRef = useRef<string>("");
  const preencheuPerfilRef = useRef(false);
  const pedidoConcluidoRef = useRef(false);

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

  // Restaura eventual rascunho salvo antes de redirecionar para /login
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

  // Pré-preenche nome e telefone da conta autenticada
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
    router.push("/login?redirectTo=/checkout");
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
      pedidoConcluidoRef.current = true;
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

  if (itens.length === 0 && !pedidoConcluidoRef.current) {
    return (
      <div className="container narrow">
        <EmptyState
          icone="cart"
          titulo="Seu carrinho está vazio"
          descricao="Adicione itens no cardápio antes de finalizar o pedido."
          acao={
            <Link href="/cardapio" className="btn btn-primary">
              <Icon name="book" size={16} /> Ver cardápio
            </Link>
          }
        />
      </div>
    );
  }

  const requerLoginOuPerfilCliente =
    isSupabaseConfigured &&
    sessao !== undefined &&
    (!sessao.autenticado || sessao.role !== "cliente");

  if (requerLoginOuPerfilCliente) {
    return (
      <div className="container narrow">
        <AuthGate
          perfilExigido="cliente"
          redirectTo="/checkout"
          usuarioInicial={
            sessao?.autenticado
              ? { nome: sessao.nome || "usuário", role: sessao.role }
              : null
          }
        />
      </div>
    );
  }

  const enviando = criarPedidoMutation.isPending;
  const lojaFechada = Boolean(loja && !loja.ativo);

  return (
    <div className="container" style={{ paddingBottom: 48 }}>
      <div>
        <Link href="/carrinho" className="btn btn-ghost btn-sm">
          <Icon name="back" size={15} /> Voltar ao carrinho
        </Link>
      </div>

      <h1 className="page-title" style={{ margin: "14px 0 18px" }}>
        Finalizar pedido
      </h1>

      {temItemIndisponivel && (
        <div className="banner bn-err" role="alert" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={20} />
          <div>
            Um ou mais itens do pedido ficaram indisponíveis.{" "}
            <Link href="/carrinho" className="linkish">
              Volte ao carrinho
            </Link>{" "}
            para removê-los.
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

      {erroEnvio && (
        <div className="banner bn-err" role="alert" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={18} />
          <div>{erroEnvio}</div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="two-col" noValidate>
        {/* Coluna esquerda: 3 painéis (Seus dados, Endereço de entrega e Forma de pagamento) */}
        <div className="stack" style={{ gap: 16 }}>
          <section className="panel" aria-labelledby="chk-sec-dados">
            <h3 id="chk-sec-dados">Seus dados</h3>

            <div className="two">
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="chk-nome">
                  Nome <span className="req">*</span>
                </label>
                <input
                  id="chk-nome"
                  type="text"
                  autoComplete="name"
                  placeholder="Ex.: Ana Beatriz Lima"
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

              <div className="field" style={{ marginBottom: 0 }}>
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
            </div>
          </section>

          <section className="panel" aria-labelledby="chk-sec-endereco">
            <h3 id="chk-sec-endereco">Endereço de entrega</h3>

            <div className="two">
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
                    aria-describedby={
                      errors.cep ? "err-cep" : buscandoCep ? "hint-cep" : undefined
                    }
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

            <div className="addr-street-row">
              <div className="field">
                <label htmlFor="chk-logradouro">
                  Rua / Avenida <span className="req">*</span>
                </label>
                <input
                  id="chk-logradouro"
                  type="text"
                  autoComplete="address-line1"
                  placeholder="Ex.: Rua das Acácias"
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
                  placeholder="Ex.: 120"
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
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="chk-bairro">
                  Bairro <span className="req">*</span>
                </label>
                <input
                  id="chk-bairro"
                  type="text"
                  placeholder="Ex.: Jardim Camélia"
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

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="chk-complemento">Complemento</label>
                <input
                  id="chk-complemento"
                  type="text"
                  placeholder="Ex.: Apto 302"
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
            </div>
          </section>

          <fieldset
            className="panel"
            style={{ minWidth: 0 }}
            aria-describedby={errors.formaPagamento ? "err-pagamento" : undefined}
          >
            <legend className="sr">Forma de pagamento</legend>
            <h3 aria-hidden="true" style={{ marginBottom: 4 }}>
              Forma de pagamento
            </h3>
            <p className="muted small" style={{ margin: "0 0 12px" }}>
              Pagamento simulado: nenhuma cobrança real é feita.
            </p>

            <div className="radio-cards">
              {OPCOES_PAGAMENTO.map((opcao) => (
                <label key={opcao.valor} className="rc">
                  <input
                    type="radio"
                    value={opcao.valor}
                    {...register("formaPagamento")}
                  />
                  <span>{opcao.rotulo}</span>
                </label>
              ))}
            </div>
            {errors.formaPagamento && (
              <span id="err-pagamento" className="err" role="alert" style={{ marginTop: 6 }}>
                {errors.formaPagamento.message}
              </span>
            )}
          </fieldset>
        </div>

        {/* Coluna direita: Resumo compacto do pedido + botão Confirmar pedido */}
        <aside className="panel sticky-side" aria-labelledby="titulo-resumo-checkout">
          <h3 id="titulo-resumo-checkout">Resumo do pedido</h3>

          <ul className="summary-list">
            {itens.map((item) => (
              <li key={item.produtoId}>
                <span>
                  {item.quantidade}× {item.nome}
                </span>
                <span className="strong">{brl(totalDaLinha(item))}</span>
              </li>
            ))}
          </ul>

          <TotalsBox subtotal={totais.subtotal} taxaEntrega={totais.taxaEntrega} />

          <button
            type="submit"
            disabled={enviando || temItemIndisponivel || lojaFechada}
            className="btn btn-primary btn-lg btn-block"
            style={{ marginTop: 16 }}
          >
            {enviando ? "Confirmando pedido..." : "Confirmar pedido"}
          </button>

          <p className="muted small center" style={{ margin: "10px 0 0" }}>
            Pagamento simulado · sem cobrança real
          </p>
        </aside>
      </form>
    </div>
  );
}
