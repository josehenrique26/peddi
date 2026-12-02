"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { listarPedidosDoCliente } from "@/services/pedidos";

/**
 * Hook de consulta da lista de pedidos do cliente com atualização automática
 * via polling (5s) e assinatura Realtime na tabela `orders`.
 */
export function usePedidosCliente() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["meus-pedidos"],
    queryFn: listarPedidosDoCliente,
    refetchInterval: 5000,
  });

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const canal = supabase
      .channel("cliente-meus-pedidos-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["meus-pedidos"] });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [queryClient]);

  return query;
}
