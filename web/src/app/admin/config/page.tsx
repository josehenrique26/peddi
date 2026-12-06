"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { z } from "zod";
import { configEmpresaSchema } from "@/lib/schemas";
import {
  lerPreco,
  normalizarSlug,
  precoParaCampo,
} from "@/lib/format";
import {
  CATEGORIAS_EMPRESA,
  CORES_MARCA,
  ICONES_MARCA,
} from "@/lib/reports";
import {
  EMPRESA_FALLBACK,
  isSupabaseConfigured,
  obterEmpresaAtual,
  supabase,
  type EstablishmentRecord,
} from "@/lib/supabase";
import { useAdminShell } from "@/components/AdminShellContext";
import { Icon } from "@/components/Icon";
import { ImageUpload } from "@/components/ImageUpload";
import {
  enviarImagemCatalogo,
  removerImagemCatalogo,
} from "@/services/catalog-storage";

type ConfigFormData = z.infer<typeof configEmpresaSchema>;

interface ToastMsg {
  texto: string;
  tipo: "ok" | "err" | "info";
}

// Rota: /admin/config — Gestão de informações da empresa (replica vanilla/admin-config.html e admin-config.js)
export default function AdminConfigPage() {
  const queryClient = useQueryClient();
  const { abrirMenuMovel } = useAdminShell();
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [confirmarDesativacao, setConfirmarDesativacao] =
    useState<ConfigFormData | null>(null);
  const [logoArquivo, setLogoArquivo] = useState<File | null>(null);
  const [logoRemovida, setLogoRemovida] = useState(false);

  function avisar(texto: string, tipo: ToastMsg["tipo"] = "ok") {
    setToast({ texto, tipo });
    setTimeout(() => {
      setToast((atual) => (atual?.texto === texto ? null : atual));
    }, 3800);
  }

  const { data: empresa = EMPRESA_FALLBACK, isLoading } = useQuery({
    queryKey: ["empresa-atual"],
    queryFn: obterEmpresaAtual,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<ConfigFormData>({
    resolver: zodResolver(configEmpresaSchema),
    defaultValues: {
      nome: empresa.nome,
      tipo_negocio: empresa.tipo_negocio,
      endereco: empresa.endereco,
      descricao: empresa.descricao || "",
      slug: empresa.slug,
      taxa_campo: precoParaCampo(empresa.taxa_entrega),
      ativo: empresa.ativo,
      cor_marca: empresa.cor_marca,
      icone_marca: empresa.icone_marca,
    },
  });

  useEffect(() => {
    if (empresa) {
      reset({
        nome: empresa.nome,
        tipo_negocio: empresa.tipo_negocio,
        endereco: empresa.endereco,
        descricao: empresa.descricao || "",
        slug: empresa.slug,
        taxa_campo: precoParaCampo(empresa.taxa_entrega),
        ativo: empresa.ativo,
        cor_marca: empresa.cor_marca,
        icone_marca: empresa.icone_marca,
      });
    }
  }, [empresa, reset]);

  const nomePrevia = watch("nome") || "Seu estabelecimento";
  const corPrevia = watch("cor_marca") || "#FF6A1A";
  const iconePrevia = watch("icone_marca") || "🍕";

  const salvarMutation = useMutation({
    mutationFn: async (dados: ConfigFormData) => {
      const slugNorm = normalizarSlug(dados.slug);
      const taxaCentavos = lerPreco(dados.taxa_campo);

      const registroAtualizado: EstablishmentRecord = {
        ...empresa,
        nome: dados.nome.trim(),
        tipo_negocio: dados.tipo_negocio,
        endereco: dados.endereco.trim(),
        descricao: (dados.descricao ?? "").trim(),
        slug: slugNorm,
        taxa_entrega: taxaCentavos,
        ativo: Boolean(dados.ativo),
        cor_marca: dados.cor_marca,
        icone_marca: dados.icone_marca,
      };

      if (!isSupabaseConfigured) {
        if (logoArquivo || logoRemovida) {
          throw new Error("Configure o Supabase para enviar ou remover a logo.");
        }
        return { registroAtualizado, avisoLimpeza: null };
      }

      // Verifica a duplicidade do slug; a unicidade do código é garantida pelo banco.
      const { data: conflitoSlug, error: erroConflitoSlug } = await supabase
        .from("establishments")
        .select("id")
        .eq("slug", slugNorm)
        .neq("id", empresa.id)
        .maybeSingle();

      if (erroConflitoSlug) throw erroConflitoSlug;
      if (conflitoSlug) {
        throw Object.assign(
          new Error("Este identificador já está em uso por outra empresa."),
          { campo: "slug" as const },
        );
      }

      let novaLogoUrl = empresa.logo_url ?? null;
      let logoEnviadaUrl: string | null = null;
      if (logoArquivo) {
        logoEnviadaUrl = await enviarImagemCatalogo("logos", empresa.id, logoArquivo);
        novaLogoUrl = logoEnviadaUrl;
      } else if (logoRemovida) {
        novaLogoUrl = null;
      }

      const { data: atualizado, error } = await supabase
        .from("establishments")
        .update({
          nome: registroAtualizado.nome,
          tipo_negocio: registroAtualizado.tipo_negocio,
          endereco: registroAtualizado.endereco,
          descricao: registroAtualizado.descricao,
          slug: registroAtualizado.slug,
          taxa_entrega: registroAtualizado.taxa_entrega,
          ativo: registroAtualizado.ativo,
          cor_marca: registroAtualizado.cor_marca,
          icone_marca: registroAtualizado.icone_marca,
          logo_url: novaLogoUrl,
        })
        .eq("id", empresa.id)
        .select("id")
        .maybeSingle();

      if (error?.code === "23505" && error.message.includes("slug")) {
        if (logoEnviadaUrl) {
          await removerImagemCatalogo("logos", empresa.id, logoEnviadaUrl);
        }
        throw Object.assign(
          new Error("Este identificador já está em uso por outra empresa."),
          { campo: "slug" as const },
        );
      }
      if (error) {
        if (logoEnviadaUrl) {
          try {
            await removerImagemCatalogo("logos", empresa.id, logoEnviadaUrl);
          } catch {
            throw new Error(
              "Não foi possível salvar as configurações; a nova imagem também precisa ser removida no Storage.",
            );
          }
        }
        throw error;
      }
      if (!atualizado) {
        if (logoEnviadaUrl) {
          await removerImagemCatalogo("logos", empresa.id, logoEnviadaUrl);
        }
        throw new Error("Estabelecimento não encontrado ou sem permissão para atualizar.");
      }

      let avisoLimpeza: string | null = null;
      if (empresa.logo_url && empresa.logo_url !== novaLogoUrl) {
        try {
          await removerImagemCatalogo("logos", empresa.id, empresa.logo_url);
        } catch {
          avisoLimpeza = "Configurações salvas, mas a logo antiga não pôde ser removida do Storage.";
        }
      }
      return {
        registroAtualizado: { ...registroAtualizado, logo_url: novaLogoUrl },
        avisoLimpeza,
      };
    },
    onSuccess: ({ registroAtualizado: atualizada, avisoLimpeza }) => {
      queryClient.setQueryData(["empresa-atual"], atualizada);
      queryClient.invalidateQueries({ queryKey: ["empresa-atual"] });
      setLogoArquivo(null);
      setLogoRemovida(false);
      avisar(avisoLimpeza || "Configurações salvas.", avisoLimpeza ? "info" : "ok");
    },
    onError: (err: Error & { campo?: string }) => {
      if (err.campo === "slug") {
        setError("slug", { message: err.message });
      }
      avisar(err.message || "Não foi possível salvar. Confira os campos.", "err");
    },
  });

  function onSubmit(dados: ConfigFormData) {
    // Se a empresa estava ativa e foi desmarcada, pede confirmação igual ao Vanilla
    if (empresa.ativo && !dados.ativo) {
      setConfirmarDesativacao(dados);
      return;
    }
    salvarMutation.mutate(dados);
  }

  async function copiarLink() {
    const link = `peddi.app/${empresa.slug}`;
    try {
      await navigator.clipboard.writeText(link);
      avisar("Link copiado.");
    } catch {
      avisar(`Copie manualmente: ${link}`, "info");
    }
  }

  async function copiarCodigoConexao() {
    try {
      await navigator.clipboard.writeText(empresa.codigo_conexao);
      avisar("Código de conexão copiado.");
    } catch {
      avisar(`Copie manualmente: ${empresa.codigo_conexao}`, "info");
    }
  }

  return (
    <>
      {toast ? (
        <div className="toasts" role="status" aria-live="polite">
          <div className={`toast ${toast.tipo === "ok" ? "" : toast.tipo}`.trim()}>
            <Icon
              name={toast.tipo === "err" ? "alert" : "check"}
              size={18}
            />
            <span>{toast.texto}</span>
          </div>
        </div>
      ) : null}

      <div className="adm-top">
        <button
          className="icon-btn burger"
          id="abrir-menu"
          type="button"
          aria-label="Abrir menu"
          onClick={abrirMenuMovel}
        >
          <Icon name="menu" size={20} />
        </button>
        <h1 className="grow">Configurações</h1>
      </div>

      {isLoading ? (
        <div className="panel muted">Carregando configurações da empresa...</div>
      ) : (
        <form
          id="form-config"
          className="stack config-form"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          {/* 1. Dados do estabelecimento */}
          <section className="panel" aria-labelledby="h-dados">
            <h3 id="h-dados">Dados do estabelecimento</h3>
            <div className="two">
              <div className="field">
                <label htmlFor="f-name">
                  Nome<span className="req" aria-hidden="true"> *</span>
                </label>
                <input
                  id="f-name"
                  type="text"
                  aria-required="true"
                  aria-invalid={Boolean(errors.nome)}
                  {...register("nome")}
                />
                {errors.nome ? (
                  <p className="err" role="alert">
                    {errors.nome.message}
                  </p>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="f-category">Categoria do negócio</label>
                <select id="f-category" {...register("tipo_negocio")}>
                  {CATEGORIAS_EMPRESA.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="f-address">
                Endereço<span className="req" aria-hidden="true"> *</span>
              </label>
              <input
                id="f-address"
                type="text"
                autoComplete="street-address"
                aria-required="true"
                aria-invalid={Boolean(errors.endereco)}
                {...register("endereco")}
              />
              {errors.endereco ? (
                <p className="err" role="alert">
                  {errors.endereco.message}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor="f-description">Descrição breve</label>
              <textarea
                id="f-description"
                maxLength={160}
                aria-describedby="h-description"
                {...register("descricao")}
              />
              <p className="hint" id="h-description">
                Aparece no topo do cardápio do cliente.
              </p>
              {errors.descricao ? (
                <p className="err" role="alert">
                  {errors.descricao.message}
                </p>
              ) : null}
            </div>
          </section>

          {/* 2. Acesso do cliente e entregador */}
          <section className="panel" aria-labelledby="h-acesso">
            <h3 id="h-acesso">Acesso do cliente</h3>
            <div className="two">
              <div className="field">
                <label htmlFor="f-slug">
                  Identificador do link<span className="req" aria-hidden="true"> *</span>
                </label>
                <input
                  id="f-slug"
                  type="text"
                  autoCapitalize="none"
                  aria-required="true"
                  aria-invalid={Boolean(errors.slug)}
                  {...register("slug")}
                />
                <p className="hint">Só letras minúsculas, números e hífen.</p>
                {errors.slug ? (
                  <p className="err" role="alert">
                    {errors.slug.message}
                  </p>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="f-code">Código de conexão</label>
                <input
                  id="f-code"
                  type="text"
                  value={empresa.codigo_conexao}
                  readOnly
                  aria-readonly="true"
                />
                <p className="hint">O código é gerenciado na tela Entregadores.</p>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={copiarCodigoConexao}
                >
                  Copiar código
                </button>
              </div>
            </div>

            <div className="banner bn-info">
              <Icon name="route" size={20} />
              <div>
                Link do cliente: <strong id="link-cliente">peddi.app/{empresa.slug}</strong>{" "}
                (endereço ilustrativo).{" "}
                <button
                  type="button"
                  className="linkish"
                  id="copiar-link"
                  onClick={copiarLink}
                >
                  Copiar link
                </button>{" "}
                ·{" "}
                <Link id="abrir-cardapio" href={`/cardapio?loja=${empresa.slug}`}>
                  Abrir cardápio
                </Link>
              </div>
            </div>
          </section>

          {/* 3. Entrega e situação */}
          <section className="panel" aria-labelledby="h-entrega">
            <h3 id="h-entrega">Entrega e situação</h3>
            <div className="field">
              <label htmlFor="f-fee">
                Taxa fixa de entrega (R$)<span className="req" aria-hidden="true"> *</span>
              </label>
              <input
                id="f-fee"
                type="text"
                inputMode="decimal"
                aria-required="true"
                aria-invalid={Boolean(errors.taxa_campo)}
                {...register("taxa_campo")}
              />
              <p className="hint">
                Vale só para novos pedidos. Pedidos anteriores mantêm a taxa da época.
              </p>
              {errors.taxa_campo ? (
                <p className="err" role="alert">
                  {errors.taxa_campo.message}
                </p>
              ) : null}
            </div>

            <label className="rc">
              <input type="checkbox" {...register("ativo")} />
              <span>
                <strong>Empresa ativa</strong>
                <br />
                <span className="muted small">
                  Inativa, a empresa não aceita novos pedidos.
                </span>
              </span>
            </label>
          </section>

          {/* 4. Identidade visual no cardápio */}
          <section className="panel" aria-labelledby="h-marca">
            <h3 id="h-marca">Identidade visual no cardápio</h3>
            <ImageUpload
              id="logo-estabelecimento"
              label="Logomarca do estabelecimento"
              imageUrl={logoRemovida ? null : empresa.logo_url ?? null}
              selectedFile={logoArquivo}
              placeholder={<span aria-hidden="true" style={{ fontSize: 32 }}>🏪</span>}
              onSelect={(file) => {
                setLogoArquivo(file);
                if (file) setLogoRemovida(false);
              }}
              onDiscardSelection={() => setLogoArquivo(null)}
              onRemoveImage={() => {
                setLogoArquivo(null);
                setLogoRemovida(true);
              }}
            />
            <div className="marca-previa">
              <span
                className="marca"
                id="previa-marca"
                aria-hidden="true"
                style={{ background: corPrevia }}
              >
                {iconePrevia}
              </span>
              <div>
                <strong id="previa-nome">{nomePrevia.trim() || "Seu estabelecimento"}</strong>
                <div className="muted small">Prévia da marca no cardápio</div>
              </div>
            </div>

            <fieldset className="field">
              <legend className="lbl">Cor da marca</legend>
              <div className="cores" role="radiogroup" aria-label="Cor da marca">
                {CORES_MARCA.map(([valor, nomeCor]) => (
                  <label key={valor} className="cor" title={nomeCor}>
                    <input
                      type="radio"
                      value={valor}
                      className="sr"
                      {...register("cor_marca")}
                    />
                    <span
                      className="cor-amostra"
                      style={{ background: valor }}
                    />
                    <span className="sr">{nomeCor}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="field">
              <legend className="lbl">Ícone</legend>
              <div className="emoji-grid" role="radiogroup" aria-label="Ícone da marca">
                {ICONES_MARCA.map((icone) => (
                  <label key={icone}>
                    <input
                      type="radio"
                      value={icone}
                      {...register("icone_marca")}
                    />
                    <span aria-hidden="true">{icone}</span>
                    <span className="sr">{icone}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </section>

          <div className="row">
            <button
              className="btn btn-primary btn-lg"
              type="submit"
              disabled={salvarMutation.isPending}
            >
              {salvarMutation.isPending ? "Salvando..." : "Salvar configurações"}
            </button>
          </div>
        </form>
      )}

      {/* Modal de confirmação ao desativar a empresa (idêntico ao Vanilla) */}
      {confirmarDesativacao ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-box">
            <div className="m-hd">
              <h2>Desativar a empresa?</h2>
            </div>
            <div className="m-bd">
              <p>
                Enquanto estiver inativa, os clientes não conseguem fazer novos pedidos.
                Os pedidos em andamento continuam normalmente.
              </p>
            </div>
            <div className="m-ft">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setConfirmarDesativacao(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger-solid"
                onClick={() => {
                  const dados = confirmarDesativacao;
                  setConfirmarDesativacao(null);
                  salvarMutation.mutate(dados);
                }}
              >
                Desativar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
