"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  type AdminProductPayload,
  definirProdutoDisponivel,
  excluirProduto,
  listarProdutosAdmin,
  salvarProduto,
} from "@/services/admin-catalog";

export const produtosAdminQueryKey = (establishmentId?: string) =>
  ["admin-products", establishmentId] as const;

function exigirEstabelecimento(establishmentId?: string): string {
  if (!establishmentId) throw new Error("Estabelecimento não identificado.");
  return establishmentId;
}

export function useProducts(establishmentId?: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: produtosAdminQueryKey(establishmentId),
    queryFn: () => listarProdutosAdmin(exigirEstabelecimento(establishmentId)),
    enabled: Boolean(establishmentId),
  });

  function invalidarCatalogo() {
    return Promise.all([
      queryClient.invalidateQueries({
        queryKey: produtosAdminQueryKey(establishmentId),
      }),
      queryClient.invalidateQueries({
        queryKey: ["cardapio-produtos", establishmentId],
      }),
    ]);
  }

  const salvar = useMutation({
    mutationFn: ({
      payload,
      productId,
    }: {
      payload: AdminProductPayload;
      productId?: string;
    }) =>
      salvarProduto(exigirEstabelecimento(establishmentId), payload, productId),
    onSuccess: invalidarCatalogo,
  });

  const excluir = useMutation({
    mutationFn: (productId: string) =>
      excluirProduto(exigirEstabelecimento(establishmentId), productId),
    onSuccess: invalidarCatalogo,
  });

  const alterarDisponibilidade = useMutation({
    mutationFn: ({
      productId,
      disponivel,
    }: {
      productId: string;
      disponivel: boolean;
    }) =>
      definirProdutoDisponivel(
        exigirEstabelecimento(establishmentId),
        productId,
        disponivel,
      ),
    onSuccess: invalidarCatalogo,
  });

  return { ...query, salvar, excluir, alterarDisponibilidade };
}
