"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ToastProvider } from "@/components/ToastProvider";
import { useCarrinho } from "@/stores/cart-store";

// Provedores globais da aplicação: TanStack Query, Context de Toasts e reidratação do carrinho.
export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 30, // 30 segundos
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  // O carrinho usa `skipHydration`: só lemos o localStorage depois que a página montou no navegador.
  useEffect(() => {
    useCarrinho.persist.rehydrate();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
