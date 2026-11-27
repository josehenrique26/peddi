import { ESTADOS_PEDIDO } from "@/lib/reports";
import { Icon } from "./Icon";

interface BadgeStatusProps {
  status: string;
}

// Selo de estado fiel ao Vanilla (.badge.b-<cor> + ícone SVG), mantendo compatibilidade com toda a aplicação
export function BadgeStatus({ status }: BadgeStatusProps) {
  const chave = (status || "recebido").toLowerCase();
  const info = ESTADOS_PEDIDO[chave] || {
    rotulo: chave.replace(/_/g, " "),
    icone: "info",
    cor: "gray",
  };

  return (
    <span className={`badge b-${info.cor}`}>
      <Icon name={info.icone} size={13} />
      <span>{info.rotulo}</span>
    </span>
  );
}
