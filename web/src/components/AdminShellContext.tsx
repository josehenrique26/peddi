"use client";

import { createContext, useContext } from "react";

interface AdminShellContextValue {
  abrirMenuMovel: () => void;
}

export const AdminShellContext = createContext<AdminShellContextValue>({
  abrirMenuMovel: () => {},
});

export const useAdminShell = () => useContext(AdminShellContext);
