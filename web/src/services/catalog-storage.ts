import { z } from "zod";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
const EXTENSAO_POR_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type CatalogImageBucket = "products" | "logos";

export function validarArquivoImagem(file: File): string | null {
  if (!Object.hasOwn(EXTENSAO_POR_MIME, file.type)) {
    return "Escolha uma imagem JPEG, PNG ou WebP.";
  }
  if (file.size === 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
    return "A imagem deve ter no máximo 2 MB.";
  }
  return null;
}

function validarEstabelecimento(establishmentId: string): void {
  if (!z.string().uuid().safeParse(establishmentId).success) {
    throw new Error("Estabelecimento inválido.");
  }
  if (!isSupabaseConfigured) {
    throw new Error("Configure o Supabase para enviar imagens.");
  }
}

export async function enviarImagemCatalogo(
  bucket: CatalogImageBucket,
  establishmentId: string,
  file: File,
): Promise<string> {
  validarEstabelecimento(establishmentId);
  const erroArquivo = validarArquivoImagem(file);
  if (erroArquivo) throw new Error(erroArquivo);

  const extensao = EXTENSAO_POR_MIME[file.type];
  const caminho = `${establishmentId}/${crypto.randomUUID()}.${extensao}`;
  const { error } = await supabase.storage.from(bucket).upload(caminho, file, {
    cacheControl: "3600",
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    if (error.message.toLowerCase().includes("size")) {
      throw new Error("A imagem deve ter no máximo 2 MB.");
    }
    throw new Error("Não foi possível enviar a imagem. Tente novamente.");
  }

  return supabase.storage.from(bucket).getPublicUrl(caminho).data.publicUrl;
}

export async function removerImagemCatalogo(
  bucket: CatalogImageBucket,
  establishmentId: string,
  publicUrl: string,
): Promise<boolean> {
  validarEstabelecimento(establishmentId);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return false;

  let url: URL;
  try {
    url = new URL(publicUrl);
  } catch {
    return false;
  }
  let baseUrl: URL;
  try {
    baseUrl = new URL(supabaseUrl);
  } catch {
    return false;
  }
  const prefixo = `/storage/v1/object/public/${bucket}/`;
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(prefixo)) {
    return false;
  }

  let caminho: string;
  try {
    caminho = decodeURIComponent(url.pathname.slice(prefixo.length));
  } catch {
    return false;
  }
  const caminhoEsperado = new RegExp(
    `^${establishmentId}/[0-9a-f-]{36}\\.(?:jpg|png|webp)$`,
    "i",
  );
  if (!caminhoEsperado.test(caminho)) return false;

  const { error } = await supabase.storage.from(bucket).remove([caminho]);
  if (error) {
    throw new Error("A imagem antiga não pôde ser removida do Storage.");
  }
  return true;
}
