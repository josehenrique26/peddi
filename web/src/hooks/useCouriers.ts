"use client";

import { useQuery } from "@tanstack/react-query";
import {
  listarEntregadores,
  listarHistoricoEntregador,
} from "@/services/couriers";

export function useCouriers(establishmentId?: string) {
  return useQuery({
    queryKey: ["admin-entregadores", establishmentId],
    queryFn: () => {
      if (!establishmentId)
        throw new Error("Estabelecimento não identificado.");
      return listarEntregadores(establishmentId);
    },
    enabled: Boolean(establishmentId),
  });
}

export function useCourierDeliveryHistory(
  establishmentId: string | undefined,
  profileId: string | null,
  aberto: boolean,
) {
  return useQuery({
    queryKey: ["admin-entregadores-historico", establishmentId, profileId],
    queryFn: () => {
      if (!establishmentId || !profileId) {
        throw new Error("Estabelecimento ou entregador não identificado.");
      }
      return listarHistoricoEntregador(establishmentId, profileId);
    },
    enabled: Boolean(establishmentId && profileId && aberto),
  });
}
