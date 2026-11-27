// Funções puras de formatação e máscaras portadas de vanilla/src/utils/format.js e validate.js

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dois = (n: number) => String(n).padStart(2, "0");

export const brl = (centavos?: number | null) => moeda.format((centavos || 0) / 100);

export function paraTimestamp(valor?: string | number | Date | null): number {
  if (!valor) return Date.now();
  if (typeof valor === "number") return valor;
  const t = new Date(valor).getTime();
  return Number.isNaN(t) ? Date.now() : t;
}

export const hora = (ts?: string | number | Date | null) => {
  const d = new Date(paraTimestamp(ts));
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
};

export const dataCurta = (ts?: string | number | Date | null) => {
  const d = new Date(paraTimestamp(ts));
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`;
};

export const plural = (n: number, singular: string, pluralTxt: string) =>
  n === 1 ? singular : pluralTxt;

// Texto digitado em reais -> centavos ("6,50" -> 650)
export function lerPreco(texto?: string | number | null): number {
  if (typeof texto === "number") return Math.round(texto * 100);
  const limpo = String(texto ?? "").replace(/[R$\s]/g, "");
  if (!limpo) return Number.NaN;
  const numero = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  return /^\d+(\.\d{1,2})?$/.test(numero) ? Math.round(Number.parseFloat(numero) * 100) : Number.NaN;
}

// Centavos -> texto para o campo do formulário (650 -> "6,50")
export const precoParaCampo = (centavos?: number | null) =>
  ((centavos || 0) / 100).toFixed(2).replace(".", ",");

// "agora", "há 12 min", "hoje, 14:05", "ontem, 21:40" ou "03/10, 19:30"
export function quando(valor?: string | number | Date | null): string {
  const ts = paraTimestamp(valor);
  const min = Math.floor((Date.now() - ts) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const d = new Date(ts);
  const hoje = new Date();
  const ontem = new Date(Date.now() - 864e5);
  if (d.toDateString() === hoje.toDateString()) return `hoje, ${hora(ts)}`;
  if (d.toDateString() === ontem.toDateString()) return `ontem, ${hora(ts)}`;
  return `${dataCurta(ts)}, ${hora(ts)}`;
}

export function inicioDoDia(ts = Date.now()): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export const apenasDigitos = (texto?: string | null) => String(texto ?? "").replace(/\D/g, "");

export function formatarCep(texto?: string | null): string {
  const d = apenasDigitos(texto).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export function formatarTelefone(texto?: string | null): string {
  const d = apenasDigitos(texto).slice(0, 11);
  if (d.length <= 2) return d;
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  const corte = d.length > 10 ? 5 : 4;
  return resto.length <= corte ? `(${ddd}) ${resto}` : `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

export const normalizarSlug = (texto?: string | null) =>
  String(texto ?? "")
    .trim()
    .toLowerCase();

export const normalizarCodigo = (texto?: string | null) =>
  String(texto ?? "")
    .trim()
    .toUpperCase();

// Exibe "PED-1011" se existir codigo_curto, ou formata os primeiros caracteres do UUID
export function codigoPedidoCurto(pedido: { id: string; codigo_curto?: string | null }): string {
  if (pedido.codigo_curto) return pedido.codigo_curto;
  if (pedido.id.startsWith("PED-")) return pedido.id;
  return `PED-${pedido.id.slice(0, 4).toUpperCase()}`;
}
