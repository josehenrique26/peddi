"use client";

import { useEffect, useState } from "react";
import { corFundoProduto } from "@/lib/cardapio";

interface ProductImageProps {
  nome: string;
  imagemUrl?: string | null;
  emoji?: string | null;
  referenciaCor?: string;
  tamanho?: "md" | "sm";
}

/** Imagem de produto com fallback automático para emoji sobre fundo pastel determinístico. */
export function ProductImage({
  nome,
  imagemUrl,
  emoji = "🍕",
  referenciaCor = "",
  tamanho = "md",
}: ProductImageProps) {
  const [falhouImagem, setFalhouImagem] = useState(false);
  const classe = tamanho === "sm" ? "pimg-sm" : "pimg";

  useEffect(() => {
    setFalhouImagem(false);
  }, [imagemUrl]);

  if (imagemUrl && !falhouImagem) {
    return (
      <img
        className={classe}
        src={imagemUrl}
        alt={nome}
        loading="lazy"
        onError={() => setFalhouImagem(true)}
      />
    );
  }

  return (
    <div
      className={classe}
      role="img"
      aria-label={nome}
      style={{ background: corFundoProduto(referenciaCor || nome) }}
    >
      <span aria-hidden="true">{emoji || "🍕"}</span>
    </div>
  );
}
