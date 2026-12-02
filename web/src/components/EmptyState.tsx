"use client";

import React from "react";
import { Icon } from "./Icon";

interface EmptyStateProps {
  icone?: string;
  titulo: string;
  descricao: string;
  acao?: React.ReactNode;
}

/** Bloco reutilizável para listas e buscas sem resultados (.empty do Design System). */
export function EmptyState({
  icone = "search",
  titulo,
  descricao,
  acao,
}: EmptyStateProps) {
  return (
    <div className="empty" role="status">
      <div className="ico-wrap" aria-hidden="true">
        <Icon name={icone} size={22} />
      </div>
      <h3>{titulo}</h3>
      <p>{descricao}</p>
      {acao && <div style={{ marginTop: 14 }}>{acao}</div>}
    </div>
  );
}
