"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { Icon } from "./Icon";

export type TipoToast = "ok" | "err" | "info";

interface ToastItem {
  id: number;
  mensagem: string;
  tipo: TipoToast;
}

interface ToastContextValue {
  avisar: (mensagem: string, tipo?: TipoToast) => void;
}

const ToastContext = createContext<ToastContextValue>({
  avisar: () => {},
});

let contadorToast = 1;

/** Provedor de notificações rápidas (.toasts / .toast do Design System) via Context API. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remover = useCallback((id: number) => {
    setToasts((atuais) => atuais.filter((item) => item.id !== id));
  }, []);

  const avisar = useCallback(
    (mensagem: string, tipo: TipoToast = "ok") => {
      const id = contadorToast++;
      setToasts((atuais) => [...atuais, { id, mensagem, tipo }]);
      window.setTimeout(() => remover(id), 3800);
    },
    [remover],
  );

  return (
    <ToastContext.Provider value={{ avisar }}>
      {children}
      {toasts.length > 0 && (
        <div className="toasts" role="region" aria-label="Notificações" aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`toast ${toast.tipo === "err" ? "err" : toast.tipo === "info" ? "info" : ""}`.trim()}
              role={toast.tipo === "err" ? "alert" : "status"}
            >
              <Icon
                name={toast.tipo === "err" ? "alert" : toast.tipo === "info" ? "info" : "checkc"}
                size={18}
              />
              <span className="grow small">{toast.mensagem}</span>
              <button
                type="button"
                onClick={() => remover(toast.id)}
                aria-label="Fechar aviso"
                style={{
                  background: "transparent",
                  border: 0,
                  color: "inherit",
                  opacity: 0.75,
                  cursor: "pointer",
                  padding: "0 2px",
                  fontWeight: 700,
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
