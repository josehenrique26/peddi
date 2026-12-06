"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { apenasDigitos, formatarTelefone } from "@/lib/format";
import { entregadorSchema, type EntregadorFormData } from "@/lib/schemas";
import {
  cadastrarEntregador,
  definirEntregadorAtivo,
  listarEntregadores,
  type EntregadorRecord,
} from "@/services/couriers";
import { useAdminShell } from "@/components/AdminShellContext";

// Rota: /admin/entregadores — Cadastro e gestão dos entregadores da empresa
export default function AdminEntregadoresPage() {
  const queryClient = useQueryClient();
  const { avisar } = useToast();
  const { abrirMenuMovel } = useAdminShell();
  const [entregadorParaStatus, setEntregadorParaStatus] =
    useState<EntregadorRecord | null>(null);
  const [codigoConexao] = useState("VILA8842");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EntregadorFormData>({
    resolver: zodResolver(entregadorSchema),
    defaultValues: { nome: "", telefone: "" },
  });

  const {
    data: entregadores = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["admin-entregadores"],
    queryFn: listarEntregadores,
  });

  const cadastrarMutation = useMutation({
    mutationFn: cadastrarEntregador,
    onSuccess: () => {
      reset({ nome: "", telefone: "" });
      queryClient.invalidateQueries({ queryKey: ["admin-entregadores"] });
      avisar("Entregador cadastrado.");
    },
    onError: (erro: Error) => {
      avisar(erro.message, "err");
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      definirEntregadorAtivo(id, ativo),
    onSuccess: (atualizado) => {
      setEntregadorParaStatus(null);
      queryClient.invalidateQueries({ queryKey: ["admin-entregadores"] });
      avisar(atualizado.ativo ? "Entregador ativado." : "Entregador inativado.");
    },
    onError: (erro: Error) => {
      setEntregadorParaStatus(null);
      avisar(erro.message, "err");
    },
  });

  function cadastrar(dados: EntregadorFormData) {
    cadastrarMutation.mutate(dados);
  }

  async function copiarCodigo() {
    try {
      await navigator.clipboard.writeText(codigoConexao);
      avisar("Código copiado.");
    } catch {
      avisar(`Copie manualmente: ${codigoConexao}`, "info");
    }
  }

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
        <h1 className="grow">Entregadores</h1>
      </div>

      <div className="stack">
        <section className="panel" aria-labelledby="titulo-cadastro">
          <h3 id="titulo-cadastro">Novo entregador</h3>
          <form className="two" onSubmit={handleSubmit(cadastrar)} noValidate>
            <div className="field">
              <label htmlFor="courier-nome">Nome</label>
              <input
                id="courier-nome"
                type="text"
                aria-required="true"
                aria-invalid={Boolean(errors.nome)}
                {...register("nome")}
              />
              {errors.nome ? (
                <p className="err" role="alert">{errors.nome.message}</p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor="courier-telefone">Telefone</label>
              <input
                id="courier-telefone"
                type="tel"
                inputMode="tel"
                maxLength={15}
                aria-required="true"
                aria-invalid={Boolean(errors.telefone)}
                {...register("telefone", {
                  onChange: (event) => {
                    event.target.value = formatarTelefone(event.target.value);
                  },
                })}
              />
              {errors.telefone ? (
                <p className="err" role="alert">{errors.telefone.message}</p>
              ) : null}
            </div>

            <div className="row">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={cadastrarMutation.isPending}
              >
                {cadastrarMutation.isPending ? "Cadastrando..." : "Cadastrar entregador"}
              </button>
            </div>
          </form>
        </section>

        <section className="panel" aria-labelledby="titulo-lista">
          <h3 id="titulo-lista">Entregadores cadastrados</h3>

          {isLoading ? (
            <p className="muted">Carregando entregadores...</p>
          ) : error ? (
            <div className="banner bn-danger" role="alert">
              <Icon name="alert" size={20} />
              <span>{(error as Error).message}</span>
            </div>
          ) : entregadores.length === 0 ? (
            <EmptyState
              icone="bike"
              titulo="Nenhum entregador cadastrado"
              descricao="Cadastre o primeiro entregador pelo formulário acima."
            />
          ) : (
            <div className="stack">
              {entregadores.map((entregador) => (
                <article
                  key={entregador.id}
                  className="row"
                  style={{ justifyContent: "space-between", alignItems: "center" }}
                >
                  <div>
                    <strong>{entregador.nome}</strong>
                    <div className="small muted">
                      {formatarTelefone(entregador.telefone)}
                    </div>
                  </div>
                  <div className="row" style={{ alignItems: "center" }}>
                    <span className={`badge ${entregador.ativo ? "b-green" : "b-red"}`}>
                      {entregador.ativo ? "Ativo" : "Inativo"}
                    </span>
                    <button
                      type="button"
                      className={`btn ${entregador.ativo ? "btn-danger" : "btn-primary"}`}
                      disabled={statusMutation.isPending}
                      onClick={() => setEntregadorParaStatus(entregador)}
                    >
                      {entregador.ativo ? "Inativar" : "Ativar"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="titulo-codigo">
          <h3 id="titulo-codigo">Código de conexão</h3>
          <div className="banner bn-info" style={{ justifyContent: "space-between" }}>
            <div>
              <span className="muted small">Código ilustrativo até o RF-EMP-11</span>
              <strong className="block" style={{ fontSize: 24, letterSpacing: 2 }}>
                {codigoConexao}
              </strong>
            </div>
            <button type="button" className="btn btn-ghost" onClick={copiarCodigo}>
              Copiar código
            </button>
          </div>
        </section>
      </div>

      {entregadorParaStatus ? (
        <ConfirmDialog
          aberto
          titulo={entregadorParaStatus.ativo ? "Inativar entregador?" : "Ativar entregador?"}
          descricao={
            entregadorParaStatus.ativo
              ? "O entregador ficará impedido de receber novas viagens. O histórico será preservado."
              : "O entregador voltará a ficar ativo para futuras viagens."
          }
          textoConfirmar={entregadorParaStatus.ativo ? "Inativar" : "Ativar"}
          textoCancelar="Cancelar"
          perigo={entregadorParaStatus.ativo}
          carregando={statusMutation.isPending}
          aoCancelar={() => setEntregadorParaStatus(null)}
          aoConfirmar={() =>
            statusMutation.mutate({
              id: entregadorParaStatus.id,
              ativo: !entregadorParaStatus.ativo,
            })
          }
        />
      ) : null}
    </>
  );
}
