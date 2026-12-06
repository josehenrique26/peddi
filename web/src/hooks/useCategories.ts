"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { produtosAdminQueryKey } from "@/hooks/useProducts";
import {
  excluirCategoria,
  listarCategoriasAdmin,
  salvarCategoria,
} from "@/services/admin-catalog";

export const categoriasAdminQueryKey = (establishmentId?: string) =>
  ["admin-categories", establishmentId] as const;

function exigirEstabelecimento(establishmentId?: string): string {
  if (!establishmentId) throw new Error("Estabelecimento não identificado.");
  return establishmentId;
}

export function useCategories(establishmentId?: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: categoriasAdminQueryKey(establishmentId),
    queryFn: () =>
      listarCategoriasAdmin(exigirEstabelecimento(establishmentId)),
    enabled: Boolean(establishmentId),
  });

  function invalidarCatalogo() {
    return Promise.all([
      queryClient.invalidateQueries({
        queryKey: categoriasAdminQueryKey(establishmentId),
      }),
      queryClient.invalidateQueries({
        queryKey: produtosAdminQueryKey(establishmentId),
      }),
      queryClient.invalidateQueries({
        queryKey: ["cardapio-categorias", establishmentId],
      }),
    ]);
  }

  const salvar = useMutation({
    mutationFn: ({ nome, categoryId }: { nome: string; categoryId?: string }) =>
      salvarCategoria(exigirEstabelecimento(establishmentId), nome, categoryId),
    onSuccess: invalidarCatalogo,
  });

  const excluir = useMutation({
    mutationFn: (categoryId: string) =>
      excluirCategoria(exigirEstabelecimento(establishmentId), categoryId),
    onSuccess: invalidarCatalogo,
  });

  return { ...query, salvar, excluir };
}
