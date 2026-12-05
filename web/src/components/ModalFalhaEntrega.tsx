"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import {
  MOTIVOS_FALHA_ENTREGA,
  type MotivoFalhaId,
} from "@/services/entregas";

interface ModalFalhaEntregaProps {
  pedidoId: string;
  codigoPedido?: string;
  nomeCliente?: string;
  isOpen: boolean;
  onClose: () => void;
  onConfirmarFalha: (motivo: string) => Promise<void>;
}

// RF-ENT-13 (#212): Modal para registro estruturado de falha na entrega via RPC `registrar_falha_entrega`
export function ModalFalhaEntrega({
  pedidoId,
  codigoPedido,
  nomeCliente,
  isOpen,
  onClose,
  onConfirmarFalha,
}: ModalFalhaEntregaProps) {
  const [motivoSelecionado, setMotivoSelecionado] =
    useState<MotivoFalhaId>("cliente_ausente");
  const [descricaoOutro, setDescricaoOutro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (isOpen) {
      setMotivoSelecionado("cliente_ausente");
      setDescricaoOutro("");
      setErro("");
    }
  }, [isOpen, pedidoId]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    let textoMotivo = "";
    if (motivoSelecionado === "outro") {
      const limpo = descricaoOutro.trim();
      if (limpo.length < 5) {
        setErro("Descreva o motivo da falha (mínimo de 5 caracteres).");
        return;
      }
      textoMotivo = `Outro motivo: ${limpo}`;
    } else {
      const item = MOTIVOS_FALHA_ENTREGA.find((m) => m.id === motivoSelecionado);
      textoMotivo = item ? `${item.titulo} — ${item.descricao}` : "Falha na entrega";
    }

    try {
      setCarregando(true);
      setErro("");
      await onConfirmarFalha(textoMotivo);
      onClose();
    } catch (err: unknown) {
      setErro(
        err instanceof Error
          ? err.message
          : "Não foi possível registrar a falha. Tente novamente."
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-falha-titulo"
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
            <Icon name="alert" size={20} />
          </div>
          <div>
            <h3 id="modal-falha-titulo" className="text-lg font-black text-gray-900">
              Registrar Falha na Entrega
            </h3>
            {(codigoPedido || nomeCliente) && (
              <p className="text-xs font-semibold text-gray-500 mt-0.5">
                {codigoPedido || ""}
                {codigoPedido && nomeCliente ? " · " : ""}
                {nomeCliente || ""}
              </p>
            )}
          </div>
        </div>

        <p className="text-xs sm:text-sm text-gray-600">
          O pedido será marcado como <strong>Não concluído</strong> com o motivo salvo para o
          estabelecimento, liberando sua rota para as próximas paradas.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-2">
            {MOTIVOS_FALHA_ENTREGA.map((motivo) => {
              const ativo = motivoSelecionado === motivo.id;
              return (
                <label
                  key={motivo.id}
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                    ativo
                      ? "bg-red-50 border-red-400 ring-1 ring-red-400"
                      : "bg-white border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="motivo_falha"
                    value={motivo.id}
                    checked={ativo}
                    onChange={() => {
                      setMotivoSelecionado(motivo.id);
                      setErro("");
                    }}
                    className="mt-1 accent-red-600"
                  />
                  <div>
                    <p className="text-sm font-bold text-gray-900">{motivo.titulo}</p>
                    <p className="text-xs text-gray-500">{motivo.descricao}</p>
                  </div>
                </label>
              );
            })}
          </div>

          {motivoSelecionado === "outro" && (
            <div>
              <label
                htmlFor="descricao-outro-motivo"
                className="block text-xs font-bold text-gray-700 mb-1"
              >
                Detalhe o ocorrido
              </label>
              <textarea
                id="descricao-outro-motivo"
                rows={3}
                value={descricaoOutro}
                onChange={(e) => {
                  setDescricaoOutro(e.target.value);
                  if (erro) setErro("");
                }}
                placeholder="Ex.: Portão fechado, telefone fora de área após 3 ligações..."
                className="w-full rounded-xl border border-gray-300 p-3 text-sm focus:border-red-500 focus:outline-none"
                autoFocus
              />
            </div>
          )}

          {erro && (
            <p role="alert" className="text-sm text-red-600 font-semibold">
              {erro}
            </p>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={carregando}
              className="flex-1 py-2.5 border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={carregando}
              className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 disabled:opacity-50 transition text-sm"
            >
              {carregando ? "Registrando..." : "Confirmar Falha"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
