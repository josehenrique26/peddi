// Funções puras de busca, filtragem e agrupamento do cardápio (portadas de vanilla/src/utils/cardapio.js).

export interface CategoriaRecord {
  id: string;
  establishment_id: string;
  nome: string;
}

export interface ProdutoRecord {
  id: string;
  establishment_id: string;
  category_id: string | null;
  nome: string;
  descricao: string;
  preco: number; // centavos
  imagem_url: string | null;
  icone_emoji: string;
  disponivel: boolean;
}

export interface SecaoCardapio {
  id: string;
  nome: string;
  produtos: ProdutoRecord[];
}

export interface FiltroCardapio {
  categoriaId?: string;
  busca?: string;
}

const FUNDOS_CATEGORIA = [
  "#FFE3D1",
  "#E4F1DC",
  "#FFF0C2",
  "#E3E9FB",
  "#F3E4F7",
  "#FDE1E1",
  "#DDF1EF",
  "#EFE7DA",
];

/** Remove acentos e converte para minúsculas para busca tolerante a digitação. */
export function normalizarTextoBusca(texto?: string | null): string {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** Filtra produtos simultaneamente pela categoria ativa ("todas" ou UUID) e pelo termo de busca. */
export function filtrarProdutos(
  produtos: ProdutoRecord[],
  { categoriaId = "todas", busca = "" }: FiltroCardapio = {},
): ProdutoRecord[] {
  const termo = normalizarTextoBusca(busca);

  return produtos.filter((produto) => {
    const naCategoria = categoriaId === "todas" || produto.category_id === categoriaId;
    if (!naCategoria) return false;

    if (!termo) return true;
    const nome = normalizarTextoBusca(produto.nome);
    const descricao = normalizarTextoBusca(produto.descricao);
    return nome.includes(termo) || descricao.includes(termo);
  });
}

/** Agrupa os produtos filtrados nas categorias cadastradas da loja, omitindo seções vazias. */
export function agruparPorCategoria(
  produtos: ProdutoRecord[],
  categorias: CategoriaRecord[],
): SecaoCardapio[] {
  const mapaCategorias = new Map<string, string>(
    categorias.map((cat) => [cat.id, cat.nome]),
  );

  const ordemIds: string[] = categorias.map((cat) => cat.id);
  const grupos = new Map<string, ProdutoRecord[]>();

  for (const produto of produtos) {
    const chave = produto.category_id && mapaCategorias.has(produto.category_id)
      ? produto.category_id
      : "outros";

    if (!grupos.has(chave)) {
      grupos.set(chave, []);
      if (!ordemIds.includes(chave)) ordemIds.push(chave);
    }
    grupos.get(chave)!.push(produto);
  }

  return ordemIds
    .filter((id) => (grupos.get(id)?.length ?? 0) > 0)
    .map((id) => ({
      id,
      nome: mapaCategorias.get(id) ?? "Outros itens",
      produtos: grupos.get(id)!,
    }));
}

/** Atribui uma cor suave determinística a partir do nome da categoria ou do produto. */
export function corFundoProduto(referencia = ""): string {
  let hash = 0;
  for (const caractere of referencia) {
    hash = (hash * 31 + caractere.charCodeAt(0)) >>> 0;
  }
  return FUNDOS_CATEGORIA[hash % FUNDOS_CATEGORIA.length];
}
