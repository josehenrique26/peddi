// Cálculos puros do Dashboard e constantes de domínio portados do Vanilla
import { dataCurta, inicioDoDia, paraTimestamp } from "./format";

const DIA = 864e5;

export const CATEGORIAS_EMPRESA = [
  "Pizzaria",
  "Hamburgueria",
  "Restaurante",
  "Marmitaria",
  "Lanchonete",
  "Doceria e sobremesas",
  "Sorveteria",
  "Outro",
] as const;

export const CORES_MARCA: [string, string][] = [
  ["#FF6A1A", "Laranja"],
  ["#E5484D", "Vermelho"],
  ["#2E9E5B", "Verde"],
  ["#2B6CB0", "Azul"],
  ["#8B5CF6", "Roxo"],
  ["#C99700", "Mostarda"],
  ["#0E8A8A", "Turquesa"],
  ["#6B7280", "Cinza"],
];

export const ICONES_MARCA = [
  "🍕",
  "🍔",
  "🍟",
  "🌭",
  "🥪",
  "🌮",
  "🍗",
  "🍤",
  "🥗",
  "🍝",
  "🍛",
  "🥘",
  "🍱",
  "🍜",
  "🧀",
  "🥤",
] as const;

export const PAGAMENTOS_ROTULO: Record<string, string> = {
  pix: "Pix na entrega",
  cartao: "Cartão na entrega",
  dinheiro: "Dinheiro",
};

export interface EstadoInfo {
  rotulo: string;
  icone: string;
  cor: "blue" | "amber" | "violet" | "orange" | "green" | "red" | "gray";
}

export const ESTADOS_PEDIDO: Record<string, EstadoInfo> = {
  recebido: { rotulo: "Recebido", icone: "inbox", cor: "blue" },
  em_preparo: { rotulo: "Em preparo", icone: "clock", cor: "amber" },
  pronto: { rotulo: "Pronto", icone: "checkc", cor: "violet" },
  saiu_para_entrega: { rotulo: "Em entrega", icone: "bike", cor: "orange" },
  em_entrega: { rotulo: "Em entrega", icone: "bike", cor: "orange" },
  entregue: { rotulo: "Entregue", icone: "check", cor: "green" },
  rejeitado: { rotulo: "Rejeitado", icone: "xc", cor: "red" },
  cancelado: { rotulo: "Cancelado", icone: "ban", cor: "gray" },
  bloqueado: { rotulo: "Bloqueado", icone: "alert", cor: "red" },
  nao_concluido: { rotulo: "Não concluído", icone: "xc", cor: "red" },
};

export interface BaldeGrafico {
  inicio: number;
  fim: number;
  rotulo: string;
  titulo: string;
  pedidos: number;
  futuro: boolean;
}

export function normalizarStatusKanban(status: string): string {
  if (status === "em_entrega") return "saiu_para_entrega";
  return status;
}

export function contarPorEstado(pedidos: any[], estado: string): number {
  return pedidos.filter((p) => {
    const st = normalizarStatusKanban(p.status || p.state);
    const alvo = normalizarStatusKanban(estado);
    return st === alvo;
  }).length;
}

export function pedidosDeHoje(pedidos: any[]): any[] {
  const zero = inicioDoDia();
  return pedidos.filter((p) => paraTimestamp(p.created_at ?? p.createdAt) >= zero);
}

export function entreguesHoje(pedidos: any[]): any[] {
  const zero = inicioDoDia();
  return pedidos.filter((p) => {
    const st = p.status || p.state;
    if (st !== "entregue") return false;
    const hist = p.order_history || p.history || [];
    const ultimo = hist.length > 0 ? hist[hist.length - 1] : null;
    const ts = paraTimestamp(ultimo?.alterado_em ?? ultimo?.at ?? p.created_at ?? p.createdAt);
    return ts >= zero;
  });
}

export function faturamentoDeHoje(pedidos: any[]): number {
  return entreguesHoje(pedidos).reduce((t, p) => t + (p.total || 0), 0);
}

export function aReceber(pedidos: any[]): number {
  return pedidos
    .filter((p) =>
      ["recebido", "em_preparo", "pronto", "saiu_para_entrega", "em_entrega"].includes(
        p.status || p.state
      )
    )
    .reduce((t, p) => t + (p.total || 0), 0);
}

export function serieDePedidos(
  pedidos: any[],
  periodo: "dia" | "semana" | "mes"
): BaldeGrafico[] {
  const agora = Date.now();
  const baldes: BaldeGrafico[] = [];

  if (periodo === "dia") {
    const zero = inicioDoDia();
    for (let i = 0; i < 24; i++) {
      const inicio = zero + i * 36e5;
      baldes.push({
        inicio,
        fim: inicio + 36e5,
        rotulo: i % 3 === 0 ? `${i}h` : "",
        titulo: `${String(i).padStart(2, "0")}h às ${String((i + 1) % 24).padStart(2, "0")}h`,
        pedidos: 0,
        futuro: false,
      });
    }
  } else {
    const n = periodo === "semana" ? 7 : 30;
    const hoje = inicioDoDia();
    for (let i = n - 1; i >= 0; i--) {
      const inicio = hoje - i * DIA;
      const d = new Date(inicio);
      const nome = d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
      baldes.push({
        inicio,
        fim: inicio + DIA,
        rotulo: n === 7 ? nome : i % 5 === 0 || i === 0 ? dataCurta(inicio) : "",
        titulo: `${nome}, ${dataCurta(inicio)}`,
        pedidos: 0,
        futuro: false,
      });
    }
  }

  for (const b of baldes) {
    b.pedidos = pedidos.filter((p) => {
      const ts = paraTimestamp(p.created_at ?? p.createdAt);
      return ts >= b.inicio && ts < b.fim;
    }).length;
    b.futuro = b.inicio > agora;
  }

  return baldes;
}
