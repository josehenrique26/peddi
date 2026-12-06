"use client";

import { createContext, useContext } from "react";

export interface AdminShellContextValue {
  abrirMenuMovel: () => void;
}

export const AdminShellContext = createContext<AdminShellContextValue>({
  abrirMenuMovel: () => {},
});

export const useAdminShell = () => useContext(AdminShellContext);
