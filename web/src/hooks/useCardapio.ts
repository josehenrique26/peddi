"use client";

import { useQuery } from "@tanstack/react-query";
import {
  listarCategoriasDaLoja,
  listarProdutosDaLoja,
  obterLojaDoCardapio,
} from "@/services/cardapio";

/**
 * Hook de dados do cardápio com cache e sincronização via TanStack Query.
 * Carrega o estabelecimento e, em seguida, suas categorias e produtos em paralelo.
 */
export function useCardapio(slugLoja?: string | null) {
  const lojaQuery = useQuery({
    queryKey: ["cardapio-loja", slugLoja ?? "principal"],
    queryFn: () => obterLojaDoCardapio(slugLoja),
  });

  const lojaId = lojaQuery.data?.id;

  const categoriasQuery = useQuery({
    queryKey: ["cardapio-categorias", lojaId],
    queryFn: () => listarCategoriasDaLoja(lojaId!),
    enabled: Boolean(lojaId),
  });

  const produtosQuery = useQuery({
    queryKey: ["cardapio-produtos", lojaId],
    queryFn: () => listarProdutosDaLoja(lojaId!),
    enabled: Boolean(lojaId),
  });

  return {
    loja: lojaQuery.data ?? null,
    categorias: categoriasQuery.data ?? [],
    produtos: produtosQuery.data ?? [],
    carregando:
      lojaQuery.isLoading ||
      (Boolean(lojaId) && (categoriasQuery.isLoading || produtosQuery.isLoading)),
    erro: lojaQuery.error || categoriasQuery.error || produtosQuery.error,
    recarregar: () => {
      lojaQuery.refetch();
      categoriasQuery.refetch();
      produtosQuery.refetch();
    },
  };
}
