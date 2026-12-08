"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { useCourierDeliveryHistory, useCouriers } from "@/hooks/useCouriers";
import { formatarTelefone } from "@/lib/format";
import { obterEmpresaAtual } from "@/lib/supabase";
import { gerarCodigoConexao } from "@/services/connection-code";
import {
  definirEntregadorAtivo,
  type EntregadorRecord,
} from "@/services/couriers";
import { useAdminShell } from "@/components/AdminShellContext";

// Rota: /admin/entregadores — Controle de entregadores vinculados e código de conexão da empresa
export default function AdminEntregadoresPage() {
  const queryClient = useQueryClient();
  const { avisar } = useToast();
  const { abrirMenuMovel } = useAdminShell();
  const [entregadorParaStatus, setEntregadorParaStatus] =
    useState<EntregadorRecord | null>(null);
  const [confirmarRenovacao, setConfirmarRenovacao] = useState(false);
  const [historicoAberto, setHistoricoAberto] = useState<string | null>(null);

  const {
    data: empresa,
    isLoading: carregandoEmpresa,
    error: erroEmpresa,
  } = useQuery({
    queryKey: ["empresa-atual"],
    queryFn: obterEmpresaAtual,
  });

  const {
    data: entregadores = [],
    isLoading,
    error,
  } = useCouriers(empresa?.id);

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

  const codigoMutation = useMutation({
    mutationFn: gerarCodigoConexao,
    onSuccess: async () => {
      setConfirmarRenovacao(false);
      await queryClient.invalidateQueries({ queryKey: ["empresa-atual"] });
      avisar("Novo código de conexão gerado.");
    },
    onError: (erro: Error) => {
      setConfirmarRenovacao(false);
      avisar(erro.message, "err");
    },
  });

  async function copiarCodigo() {
    if (!empresa) {
      avisar("O código de conexão ainda não está disponível.", "err");
      return;
    }

    try {
      await navigator.clipboard.writeText(empresa.codigo_conexao);
      avisar("Código de conexão copiado.");
    } catch {
      avisar(`Copie manualmente: ${empresa.codigo_conexao}`, "info");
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
              titulo="Nenhum entregador vinculado"
              descricao="Compartilhe o código de conexão abaixo para que entregadores se vinculem no cadastro."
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
                    <span
                      className={`badge ${entregador.profile_id ? "b-green" : "b-orange"}`}
                    >
                      {entregador.profile_id ? "Conta vinculada" : "Aguardando vínculo"}
                    </span>
                    {entregador.profile_id ? (
                      <HistoricoEntregador
                        establishmentId={empresa?.id}
                        profileId={entregador.profile_id}
                        aberto={historicoAberto === entregador.id}
                        aoAlternar={() =>
                          setHistoricoAberto((atual) =>
                            atual === entregador.id ? null : entregador.id,
                          )
                        }
                      />
                    ) : null}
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
          {carregandoEmpresa ? (
            <p className="muted" role="status">Carregando código...</p>
          ) : erroEmpresa ? (
            <div className="banner bn-danger" role="alert">
              <Icon name="alert" size={20} />
              <span>{erroEmpresa.message}</span>
            </div>
          ) : empresa ? (
            <>
              <div className="banner bn-info" style={{ justifyContent: "space-between" }}>
                <div>
                  <span className="muted small">Código atual da empresa</span>
                  <strong className="block" style={{ fontSize: 24, letterSpacing: 2 }}>
                    {empresa.codigo_conexao}
                  </strong>
                </div>
                <div className="row">
                  <button type="button" className="btn btn-ghost" onClick={copiarCodigo}>
                    Copiar código
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={codigoMutation.isPending}
                    onClick={() => setConfirmarRenovacao(true)}
                  >
                    {codigoMutation.isPending ? "Gerando..." : "Gerar novo código"}
                  </button>
                </div>
              </div>
              <p className="hint">
                Compartilhe este código com o entregador. Para vincular a conta, ele deve
                informar este código e o mesmo telefone usado no pré-cadastro.
              </p>
              <p className="hint">
                Ao renovar, o código anterior deixa de aceitar novos vínculos. Contas já
                vinculadas continuam conectadas à empresa.
              </p>
            </>
          ) : (
            <p className="err" role="alert">Nenhum estabelecimento vinculado à conta.</p>
          )}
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
      {confirmarRenovacao ? (
        <ConfirmDialog
          aberto
          titulo="Renovar código de conexão?"
          descricao="O código atual será invalidado imediatamente. Tentativas de vínculo ainda não confirmadas que usem o código antigo não poderão ser concluídas; entregadores já vinculados continuam conectados."
          textoConfirmar="Gerar novo código"
          textoCancelar="Manter código atual"
          carregando={codigoMutation.isPending}
          aoCancelar={() => setConfirmarRenovacao(false)}
          aoConfirmar={() => codigoMutation.mutate()}
        />
      ) : null}
    </>
  );
}

function HistoricoEntregador({
  establishmentId,
  profileId,
  aberto,
  aoAlternar,
}: {
  establishmentId?: string;
  profileId: string;
  aberto: boolean;
  aoAlternar: () => void;
}) {
  const { data, isLoading, error } = useCourierDeliveryHistory(
    establishmentId,
    profileId,
    aberto,
  );
  const painelId = `historico-entregador-${profileId}`;

  return (
    <div style={{ marginTop: 8 }}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-expanded={aberto}
        aria-controls={painelId}
        onClick={aoAlternar}
      >
        {aberto ? "Ocultar histórico" : "Histórico de entregas"}
      </button>
      {aberto ? (
        <div id={painelId} className="panel" style={{ marginTop: 8 }}>
          {isLoading ? (
            <p className="muted small" role="status">Carregando histórico...</p>
          ) : error ? (
            <p className="err" role="alert">
              {error instanceof Error ? error.message : "Não foi possível carregar o histórico."}
            </p>
          ) : !data?.total ? (
            <p className="muted small">Nenhuma entrega concluída por este entregador.</p>
          ) : (
            <>
              <strong className="small">{data.total} entregas concluídas</strong>
              <ul className="stack" style={{ marginTop: 8 }}>
                {data.entregas.map((entrega) => (
                  <li className="small" key={entrega.id}>
                    {entrega.codigo_curto || `Pedido ${entrega.id.slice(0, 8)}`}
                    {" · "}
                    {new Date(entrega.concluida_em).toLocaleString("pt-BR")}
                  </li>
                ))}
              </ul>
              {data.total > data.entregas.length ? (
                <p className="hint">Exibindo as 10 entregas concluídas mais recentes.</p>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
