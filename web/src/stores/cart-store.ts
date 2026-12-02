import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  type ItemCarrinho,
  MAX_QUANTIDADE_POR_ITEM,
  normalizarObservacao,
} from "@/lib/carrinho";

// Estado global do carrinho (Zustand).
// Fica salvo apenas no navegador (localStorage) com o middleware `persist`:
// não criamos tabelas temporárias no banco, o pedido só vai para o Supabase no checkout.

/** Dados do produto necessários para colocá-lo no carrinho. */
export type ProdutoParaCarrinho = Omit<ItemCarrinho, "quantidade" | "observacao">;

/**
 * Resultado de uma tentativa de adicionar um item:
 * - "adicionado": deu certo;
 * - "limite_atingido": o item já está no limite de unidades;
 * - "outra_loja": o carrinho tem itens de outro estabelecimento (um pedido = uma loja).
 */
export type ResultadoAdicao = "adicionado" | "limite_atingido" | "outra_loja";

interface CarrinhoState {
  /** Estabelecimento dono dos itens do carrinho (null quando vazio). */
  lojaId: string | null;
  itens: ItemCarrinho[];

  adicionarItem: (lojaId: string, produto: ProdutoParaCarrinho) => ResultadoAdicao;
  diminuirItem: (produtoId: string) => void;
  atualizarQuantidade: (produtoId: string, quantidade: number) => void;
  definirObservacao: (produtoId: string, observacao: string) => void;
  removerItem: (produtoId: string) => void;
  limparCarrinho: () => void;
}

const CARRINHO_VAZIO = { lojaId: null, itens: [] as ItemCarrinho[] };

export const useCarrinho = create<CarrinhoState>()(
  persist(
    (set, get) => ({
      ...CARRINHO_VAZIO,

      adicionarItem: (lojaId, produto) => {
        const { lojaId: lojaAtual, itens } = get();
        if (itens.length > 0 && lojaAtual !== lojaId) return "outra_loja";

        const existente = itens.find((item) => item.produtoId === produto.produtoId);
        if (existente && existente.quantidade >= MAX_QUANTIDADE_POR_ITEM) {
          return "limite_atingido";
        }

        const novosItens = existente
          ? itens.map((item) =>
              item.produtoId === produto.produtoId
                ? { ...item, quantidade: item.quantidade + 1 }
                : item,
            )
          : [...itens, { ...produto, quantidade: 1, observacao: "" }];

        set({ lojaId, itens: novosItens });
        return "adicionado";
      },

      diminuirItem: (produtoId) => {
        const item = get().itens.find((i) => i.produtoId === produtoId);
        if (item) get().atualizarQuantidade(produtoId, item.quantidade - 1);
      },

      atualizarQuantidade: (produtoId, quantidade) => {
        // Chegou a zero: o item sai do carrinho automaticamente.
        if (quantidade <= 0) {
          get().removerItem(produtoId);
          return;
        }
        const limitada = Math.min(quantidade, MAX_QUANTIDADE_POR_ITEM);
        set((state) => ({
          itens: state.itens.map((item) =>
            item.produtoId === produtoId ? { ...item, quantidade: limitada } : item,
          ),
        }));
      },

      definirObservacao: (produtoId, observacao) =>
        set((state) => ({
          itens: state.itens.map((item) =>
            item.produtoId === produtoId
              ? { ...item, observacao: normalizarObservacao(observacao) }
              : item,
          ),
        })),

      removerItem: (produtoId) =>
        set((state) => {
          const itens = state.itens.filter((item) => item.produtoId !== produtoId);
          return { itens, lojaId: itens.length > 0 ? state.lojaId : null };
        }),

      limparCarrinho: () => set(CARRINHO_VAZIO),
    }),
    {
      name: "peddi-carrinho",
      storage: createJSONStorage(() => localStorage),
      // Salva só os dados; as funções são recriadas pelo próprio store.
      partialize: ({ lojaId, itens }) => ({ lojaId, itens }),
      // A versão 1 guardava os itens em outro formato: descartamos para evitar dados inválidos.
      version: 2,
      migrate: (salvo, versao) => (versao < 2 ? CARRINHO_VAZIO : salvo) as typeof CARRINHO_VAZIO,
      // A leitura do localStorage é feita no <Providers> depois da montagem,
      // evitando diferença entre o HTML do servidor e o do navegador (hydration mismatch).
      skipHydration: true,
    },
  ),
);
