"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useCarrinho } from "@/stores/cart-store";

// Provedores globais da aplicação: cache do TanStack Query e leitura do carrinho salvo.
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
      })
  );

  // O carrinho usa `skipHydration`: só lemos o localStorage depois que a página montou no navegador.
  useEffect(() => {
    useCarrinho.persist.rehydrate();
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
