"use client";

import React from "react";

interface ConfirmDialogProps {
  aberto: boolean;
  titulo: string;
  descricao: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  perigo?: boolean;
  carregando?: boolean;
  aoConfirmar: () => void;
  aoCancelar: () => void;
}

/** Modal de confirmação acessível (.modal-backdrop / .modal-box do Design System). */
export function ConfirmDialog({
  aberto,
  titulo,
  descricao,
  textoConfirmar = "Confirmar",
  textoCancelar = "Voltar",
  perigo = false,
  carregando = false,
  aoConfirmar,
  aoCancelar,
}: ConfirmDialogProps) {
  if (!aberto) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-confirm-titulo"
      onClick={(e) => {
        if (e.target === e.currentTarget && !carregando) aoCancelar();
      }}
    >
      <div className="modal-box" style={{ maxWidth: 440 }}>
        <div className="m-hd">
          <h3 id="modal-confirm-titulo">{titulo}</h3>
        </div>
        <div className="m-bd">
          <p className="muted" style={{ margin: 0 }}>
            {descricao}
          </p>
        </div>
        <div className="m-ft">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={carregando}
            onClick={aoCancelar}
          >
            {textoCancelar}
          </button>
          <button
            type="button"
            className={`btn ${perigo ? "btn-danger-solid" : "btn-primary"}`}
            disabled={carregando}
            onClick={aoConfirmar}
          >
            {carregando ? "Aguarde..." : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
}
