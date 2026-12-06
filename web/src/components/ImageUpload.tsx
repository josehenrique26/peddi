"use client";

import { type ReactNode, useEffect, useState } from "react";
import { validarArquivoImagem } from "@/services/catalog-storage";

interface ImageUploadProps {
  id: string;
  label: string;
  imageUrl: string | null;
  selectedFile: File | null;
  placeholder: ReactNode;
  onSelect: (file: File | null) => void;
  onDiscardSelection: () => void;
  onRemoveImage: () => void;
}

export function ImageUpload({
  id,
  label,
  imageUrl,
  selectedFile,
  placeholder,
  onSelect,
  onDiscardSelection,
  onRemoveImage,
}: ImageUploadProps) {
  const [erro, setErro] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  function selecionarArquivo(file: File | undefined) {
    setErro("");
    if (!file) return;
    const erroArquivo = validarArquivoImagem(file);
    if (erroArquivo) {
      setErro(erroArquivo);
      onSelect(null);
      return;
    }
    onSelect(file);
  }

  const imagemExibida = previewUrl || imageUrl;

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="row" style={{ alignItems: "center" }}>
        {imagemExibida ? (
          // biome-ignore lint/performance/noImgElement: Supabase public URLs use environment-specific hosts.
          <img
            src={imagemExibida}
            alt={`Prévia: ${label}`}
            width={96}
            height={96}
            style={{ objectFit: "cover", borderRadius: 12 }}
          />
        ) : (
          <div
            role="img"
            aria-label="Sem imagem selecionada"
            style={{
              width: 96,
              height: 96,
              display: "grid",
              placeItems: "center",
              borderRadius: 12,
              background: "var(--surface-2, #f3f4f6)",
            }}
          >
            {placeholder}
          </div>
        )}
        <div className="stack">
          <input
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-describedby={`${id}-hint ${id}-error`}
            aria-invalid={Boolean(erro)}
            onChange={(event) => {
              selecionarArquivo(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
          <p className="hint" id={`${id}-hint`}>
            JPEG, PNG ou WebP; tamanho máximo de 2 MB.
          </p>
          {selectedFile ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onDiscardSelection}
            >
              Cancelar nova imagem
            </button>
          ) : imageUrl ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onRemoveImage}
            >
              Remover imagem
            </button>
          ) : null}
          <p className="err" id={`${id}-error`} role="alert">
            {erro}
          </p>
        </div>
      </div>
    </div>
  );
}
