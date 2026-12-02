// Regras e cálculos do carrinho do cliente.
// São funções puras (sem efeitos colaterais): recebem dados e devolvem um resultado.
// Ficam separadas do store para serem reaproveitadas no cardápio, no carrinho e no checkout.

/** Limite de unidades de um mesmo produto no carrinho (mesma regra do Projeto 1.1). */
export const MAX_QUANTIDADE_POR_ITEM = 20;

/** Tamanho máximo da observação de um item (ex.: "sem cebola"). */
export const MAX_CARACTERES_OBSERVACAO = 120;

/** Uma linha do carrinho. Valores monetários sempre em centavos. */
export interface ItemCarrinho {
  produtoId: string;
  nome: string;
  preco: number;
  quantidade: number;
  observacao: string;
  imagemUrl: string | null;
  emoji: string;
}

export interface TotaisCarrinho {
  subtotal: number;
  taxaEntrega: number;
  total: number;
}

/** Quantidade total de unidades no carrinho (2 pizzas + 1 refri = 3). */
export const contarItens = (itens: ItemCarrinho[]): number =>
  itens.reduce((total, item) => total + item.quantidade, 0);

/** Valor de uma linha: preço unitário × quantidade. */
export const totalDaLinha = (item: ItemCarrinho): number => item.preco * item.quantidade;

/** Soma de todas as linhas do carrinho. */
export const calcularSubtotal = (itens: ItemCarrinho[]): number =>
  itens.reduce((total, item) => total + totalDaLinha(item), 0);

/** Subtotal, taxa de entrega e total. Carrinho vazio não cobra taxa. */
export function calcularTotais(itens: ItemCarrinho[], taxaEntrega: number): TotaisCarrinho {
  const subtotal = calcularSubtotal(itens);
  const taxa = itens.length > 0 ? taxaEntrega : 0;
  return { subtotal, taxaEntrega: taxa, total: subtotal + taxa };
}

/** Quantas unidades de um produto já estão no carrinho (0 se não estiver). */
export const quantidadeNoCarrinho = (itens: ItemCarrinho[], produtoId: string): number =>
  itens.find((item) => item.produtoId === produtoId)?.quantidade ?? 0;

/** Remove espaços das pontas e corta a observação no limite permitido. */
export const normalizarObservacao = (texto: string): string =>
  texto.trim().slice(0, MAX_CARACTERES_OBSERVACAO);
