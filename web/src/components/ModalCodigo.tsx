"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { codigoEntregaSchema } from "@/lib/schemas";
import {
  LIMITE_TENTATIVAS_CODIGO,
  type ResultadoConfirmarEntrega,
} from "@/services/entregas";

interface ModalCodigoProps {
  pedidoId: string;
  codigoPedido?: string;
  nomeCliente?: string;
  tentativasAtuais?: number;
  isOpen: boolean;
  onClose: () => void;
  onConfirmar: (codigo: string) => Promise<ResultadoConfirmarEntrega | void>;
  onAbrirFalha?: () => void;
}

// RF-ENT-13 (#212): Modal para validação atômica do código de 4 dígitos com controle de 3 tentativas
export function ModalCodigo({
  pedidoId,
  codigoPedido,
  nomeCliente,
  tentativasAtuais = 0,
  isOpen,
  onClose,
  onConfirmar,
  onAbrirFalha,
}: ModalCodigoProps) {
  const [codigo, setCodigo] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [tentativas, setTentativas] = useState(tentativasAtuais);
  const [bloqueado, setBloqueado] = useState(
    tentativasAtuais >= LIMITE_TENTATIVAS_CODIGO
  );

  useEffect(() => {
    if (isOpen) {
      setCodigo("");
      setErro("");
      setTentativas(tentativasAtuais);
      setBloqueado(tentativasAtuais >= LIMITE_TENTATIVAS_CODIGO);
    }
  }, [isOpen, pedidoId, tentativasAtuais]);

  if (!isOpen) return null;

  const restantes = Math.max(0, LIMITE_TENTATIVAS_CODIGO - tentativas);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (bloqueado) return;

    const validacao = codigoEntregaSchema.safeParse({ codigo });
    if (!validacao.success) {
      setErro(validacao.error.issues[0]?.message || "O código deve conter 4 dígitos.");
      return;
    }

    try {
      setCarregando(true);
      setErro("");
      const resultado = await onConfirmar(codigo);

      if (!resultado || resultado.ok) {
        onClose();
        return;
      }

      if (typeof resultado.tentativas === "number") {
        setTentativas(resultado.tentativas);
      }

      if (resultado.bloqueado) {
        setBloqueado(true);
        setErro(
          resultado.erro ||
            "Limite de 3 tentativas atingido. Confirmação bloqueada; registre a falha na entrega."
        );
      } else {
        setCodigo("");
        setErro(resultado.erro || "Código incorreto. Tente novamente.");
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Erro ao validar o código. Tente novamente.";
      setErro(msg);
      if (msg.toLowerCase().includes("bloqueado")) {
        setBloqueado(true);
      }
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-codigo-titulo"
    >
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="modal-codigo-titulo" className="text-xl font-black text-gray-900">
              Confirmar Entrega
            </h3>
            {(codigoPedido || nomeCliente) && (
              <p className="text-xs font-semibold text-gray-500 mt-0.5">
                {codigoPedido ? `${codigoPedido}` : ""}
                {codigoPedido && nomeCliente ? " · " : ""}
                {nomeCliente || ""}
              </p>
            )}
          </div>

          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-full ${
              bloqueado
                ? "bg-red-100 text-red-700"
                : tentativas > 0
                  ? "bg-amber-100 text-amber-800"
                  : "bg-gray-100 text-gray-600"
            }`}
          >
            {tentativas}/{LIMITE_TENTATIVAS_CODIGO} tentativas
          </span>
        </div>

        {bloqueado ? (
          <div className="space-y-4">
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 flex items-start gap-2.5">
              <Icon name="ban" size={18} className="text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Confirmação bloqueada</p>
                <p className="mt-1 text-xs leading-relaxed">
                  {erro ||
                    "O limite de 3 tentativas incorretas foi atingido. Registre o motivo da falha para encerrar esta parada sem travar a viagem."}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition text-sm"
              >
                Fechar
              </button>
              {onAbrirFalha && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAbrirFalha();
                  }}
                  className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition text-sm"
                >
                  Registrar Falha
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-600">
              Peça ao cliente o código de 4 dígitos exibido na tela dele. Restam{" "}
              <strong>{restantes}</strong> {restantes === 1 ? "tentativa" : "tentativas"}.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={codigo}
                onChange={(e) => {
                  setCodigo(e.target.value.replace(/\D/g, "").slice(0, 4));
                  if (erro) setErro("");
                }}
                placeholder="0000"
                aria-label="Código de confirmação de 4 dígitos"
                className="w-full text-center text-3xl font-mono font-bold tracking-[0.4em] py-3 border-2 border-gray-300 rounded-xl focus:border-orange-600 focus:outline-none"
                autoFocus
              />

              {erro && (
                <p role="alert" className="text-sm text-red-600 font-semibold text-center">
                  {erro}
                </p>
              )}

              <div className="flex gap-2">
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
                  disabled={carregando || codigo.length !== 4}
                  className="flex-1 py-2.5 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 disabled:opacity-50 transition text-sm"
                >
                  {carregando ? "Validando..." : "Confirmar"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
