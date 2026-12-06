import { z } from "zod";
import { categoriaSchema, produtoPayloadSchema } from "@/lib/schemas";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export interface AdminCategoryRecord {
  id: string;
  establishment_id: string;
  nome: string;
}

export interface AdminProductRecord {
  id: string;
  establishment_id: string;
  category_id: string | null;
  nome: string;
  descricao: string;
  preco: number;
  imagem_url: string | null;
  icone_emoji: string;
  disponivel: boolean;
  created_at: string;
  categoria: Pick<AdminCategoryRecord, "id" | "nome"> | null;
}

export type AdminProductPayload = z.infer<typeof produtoPayloadSchema>;

interface ProductQueryRow extends Omit<AdminProductRecord, "categoria"> {
  categories: Pick<AdminCategoryRecord, "id" | "nome"> | null;
}

function erroLegivel(error: { code?: string; message?: string }): Error {
  if (error.code === "42501") {
    return new Error(
      "Você não tem permissão para alterar este estabelecimento.",
    );
  }
  if (error.code === "23503") {
    return new Error(
      "A categoria está em uso ou não pertence a este estabelecimento.",
    );
  }
  if (error.code === "23505") {
    return new Error("Já existe uma categoria com esse nome.");
  }
  if (error.code === "23514") {
    return new Error(
      "Confira os campos obrigatórios do produto ou da categoria.",
    );
  }
  return new Error(error.message || "Não foi possível concluir a operação.");
}

function validarEstabelecimento(establishmentId: string): void {
  if (!z.string().uuid().safeParse(establishmentId).success) {
    throw new Error("Estabelecimento inválido.");
  }
  if (!isSupabaseConfigured) {
    throw new Error("Configure o Supabase para gerenciar o cardápio.");
  }
}

export async function listarProdutosAdmin(
  establishmentId: string,
): Promise<AdminProductRecord[]> {
  validarEstabelecimento(establishmentId);
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, establishment_id, category_id, nome, descricao, preco, imagem_url, icone_emoji, disponivel, created_at, categories(id, nome)",
    )
    .eq("establishment_id", establishmentId)
    .order("nome")
    .returns<ProductQueryRow[]>();

  if (error) throw erroLegivel(error);
  return (data ?? []).map(({ categories, ...produto }) => ({
    ...produto,
    categoria: categories,
  }));
}

export async function listarCategoriasAdmin(
  establishmentId: string,
): Promise<AdminCategoryRecord[]> {
  validarEstabelecimento(establishmentId);
  const { data, error } = await supabase
    .from("categories")
    .select("id, establishment_id, nome")
    .eq("establishment_id", establishmentId)
    .order("nome")
    .returns<AdminCategoryRecord[]>();

  if (error) throw erroLegivel(error);
  return data ?? [];
}

export async function salvarProduto(
  establishmentId: string,
  payload: AdminProductPayload,
  productId?: string,
): Promise<void> {
  validarEstabelecimento(establishmentId);
  const dados = produtoPayloadSchema.parse(payload);
  const registro = {
    establishment_id: establishmentId,
    category_id: dados.categoryId,
    nome: dados.nome,
    descricao: dados.descricao,
    preco: dados.preco,
    disponivel: dados.disponivel,
    imagem_url: dados.imagem_url ?? null,
    icone_emoji: dados.icone_emoji,
  };

  if (productId) {
    const { data, error } = await supabase
      .from("products")
      .update(registro)
      .eq("id", productId)
      .eq("establishment_id", establishmentId)
      .select("id")
      .maybeSingle();
    if (error) throw erroLegivel(error);
    if (!data) throw new Error("Produto não encontrado neste estabelecimento.");
    return;
  }

  const { error } = await supabase.from("products").insert(registro);
  if (error) throw erroLegivel(error);
}

export async function excluirProduto(
  establishmentId: string,
  productId: string,
): Promise<void> {
  validarEstabelecimento(establishmentId);
  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", productId)
    .eq("establishment_id", establishmentId)
    .select("id")
    .maybeSingle();
  if (error) throw erroLegivel(error);
  if (!data) throw new Error("Produto não encontrado neste estabelecimento.");
}

export async function definirProdutoDisponivel(
  establishmentId: string,
  productId: string,
  disponivel: boolean,
): Promise<void> {
  validarEstabelecimento(establishmentId);
  const { data, error } = await supabase
    .from("products")
    .update({ disponivel })
    .eq("id", productId)
    .eq("establishment_id", establishmentId)
    .select("id")
    .maybeSingle();
  if (error) throw erroLegivel(error);
  if (!data) throw new Error("Produto não encontrado neste estabelecimento.");
}

export async function salvarCategoria(
  establishmentId: string,
  nome: string,
  categoryId?: string,
): Promise<void> {
  validarEstabelecimento(establishmentId);
  const categoria = categoriaSchema.parse({ nome });
  if (categoryId) {
    const { data, error } = await supabase
      .from("categories")
      .update({ nome: categoria.nome })
      .eq("id", categoryId)
      .eq("establishment_id", establishmentId)
      .select("id")
      .maybeSingle();
    if (error) throw erroLegivel(error);
    if (!data)
      throw new Error("Categoria não encontrada neste estabelecimento.");
    return;
  }

  const { error } = await supabase
    .from("categories")
    .insert({ establishment_id: establishmentId, nome: categoria.nome });
  if (error) throw erroLegivel(error);
}

export async function excluirCategoria(
  establishmentId: string,
  categoryId: string,
): Promise<void> {
  validarEstabelecimento(establishmentId);
  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("establishment_id", establishmentId)
    .select("id")
    .maybeSingle();
  if (error) throw erroLegivel(error);
  if (!data) throw new Error("Categoria não encontrada neste estabelecimento.");
}
