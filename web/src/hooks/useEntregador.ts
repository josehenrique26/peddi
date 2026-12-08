"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  buscarViagemAtiva,
  confirmarEntregaRpc,
  iniciarViagemRpc,
  listarPedidosDisponiveis,
  registrarFalhaEntregaRpc,
} from "@/services/entregas";

export const CHAVE_PEDIDOS_DISPONIVEIS = ["entregador", "pedidos-disponiveis"] as const;
export const CHAVE_VIAGEM_ATIVA = ["entregador", "viagem-ativa"] as const;

export function usePedidosDisponiveis() {
  return useQuery({
    queryKey: CHAVE_PEDIDOS_DISPONIVEIS,
    queryFn: listarPedidosDisponiveis,
    refetchInterval: 5000,
  });
}

export function useViagemAtiva() {
  return useQuery({
    queryKey: CHAVE_VIAGEM_ATIVA,
    queryFn: buscarViagemAtiva,
    refetchInterval: 4000,
  });
}

export function useIniciarViagem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderIds: string[]) => iniciarViagemRpc(orderIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CHAVE_PEDIDOS_DISPONIVEIS });
      queryClient.invalidateQueries({ queryKey: CHAVE_VIAGEM_ATIVA });
    },
    onError: () => {
      // Atualiza listas caso algum pedido já tenha sido reservado por outro entregador
      queryClient.invalidateQueries({ queryKey: CHAVE_PEDIDOS_DISPONIVEIS });
      queryClient.invalidateQueries({ queryKey: CHAVE_VIAGEM_ATIVA });
    },
  });
}

export function useConfirmarEntrega() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, codigo }: { orderId: string; codigo: string }) =>
      confirmarEntregaRpc(orderId, codigo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CHAVE_VIAGEM_ATIVA });
      queryClient.invalidateQueries({ queryKey: CHAVE_PEDIDOS_DISPONIVEIS });
    },
  });
}

export function useRegistrarFalhaEntrega() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, motivo }: { orderId: string; motivo: string }) =>
      registrarFalhaEntregaRpc(orderId, motivo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CHAVE_VIAGEM_ATIVA });
      queryClient.invalidateQueries({ queryKey: CHAVE_PEDIDOS_DISPONIVEIS });
    },
  });
}
