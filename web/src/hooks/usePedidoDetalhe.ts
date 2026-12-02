"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { obterPedidoDetalhadoCliente } from "@/services/pedidos";

/**
 * Hook para acompanhamento em tempo real de um pedido específico (/pedidos/[id]),
 * combinando polling (4s) e assinatura Realtime em `orders` e `order_history`.
 */
export function usePedidoDetalhe(pedidoId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["pedido-detalhe", pedidoId],
    queryFn: () => obterPedidoDetalhadoCliente(pedidoId),
    enabled: Boolean(pedidoId),
    refetchInterval: 4000,
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !pedidoId) return;

    const invalidar = () => {
      queryClient.invalidateQueries({ queryKey: ["pedido-detalhe", pedidoId] });
      queryClient.invalidateQueries({ queryKey: ["meus-pedidos"] });
    };

    const canal = supabase
      .channel(`cliente-pedido-${pedidoId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `id=eq.${pedidoId}`,
        },
        invalidar,
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "order_history",
          filter: `order_id=eq.${pedidoId}`,
        },
        invalidar,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [pedidoId, queryClient]);

  return query;
}
