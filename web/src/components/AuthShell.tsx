import Link from "next/link";
import { Icon } from "./Icon";

export type TipoComanda = "login" | "cliente" | "empresa" | "entregador";

// A "comanda" do lado esquerdo muda conforme a tela/perfil (PAPER do protótipo)
const COMANDA: Record<TipoComanda, { icone: string; titulo: string; itens: string[] }> = {
  login: {
    icone: "receipt",
    titulo: "PED-1042 · em entrega",
    itens: ["Recebido às 19:02", "Preparo concluído às 19:24", "Saiu para entrega às 19:27"],
  },
  cliente: {
    icone: "user",
    titulo: "Comanda do cliente",
    itens: ["Cardápio de cada loja", "Acompanhamento em tempo real", "Código para confirmar a entrega"],
  },
  empresa: {
    icone: "store",
    titulo: "Painel da loja",
    itens: ["Pedidos em quadro por etapa", "Cardápio e entregadores", "Taxa fixa e link próprio"],
  },
  entregador: {
    icone: "bike",
    titulo: "Viagem do entregador",
    itens: ["Até 3 pedidos por viagem", "Retirada e entrega registradas", "Confirmação pelo código do cliente"],
  },
};

export function LogoMarca({ tamanho = 30 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#FF6A1A" />
      <path
        d="M13 24V9h5.6a4.4 4.4 0 0 1 0 8.8H13"
        fill="none"
        stroke="#1B1D22"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M5.5 13h3.5M5.5 19h3.5" stroke="#1B1D22" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

interface AuthShellProps {
  tipo: TipoComanda;
  titulo: string;
  rodape: React.ReactNode;
  children: React.ReactNode;
}

/** Estrutura de duas colunas das telas de Login e Cadastro (authShell do protótipo). */
export function AuthShell({ tipo, titulo, rodape, children }: AuthShellProps) {
  const comanda = COMANDA[tipo];

  return (
    <div className="auth">
      <aside className="auth-side">
        <span className="logo" style={{ color: "var(--on-graphite)", position: "relative" }}>
          <LogoMarca />
          <span>Peddi</span>
        </span>

        <div style={{ display: "grid", gap: 26 }}>
          <h2>{titulo}</h2>
          <div className="paper" aria-hidden="true">
            <div className="hd">
              <Icon name={comanda.icone} size={22} />
              {comanda.titulo}
            </div>
            <div className="perf" />
            <ul>
              {comanda.itens.map((item) => (
                <li key={item}>
                  <Icon name="check" size={16} />
                  {item}
                </li>
              ))}
            </ul>
            <div className="perf" />
            {tipo === "login" ? (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="small" style={{ color: "#656972" }}>
                  Código de entrega
                </span>
                <span className="digits">
                  {["•", "•", "•", "•"].map((d, i) => (
                    <b key={i}>{d}</b>
                  ))}
                </span>
              </div>
            ) : (
              <div className="bars" />
            )}
          </div>
        </div>

        <span className="small" style={{ color: "var(--on-graphite-muted)", position: "relative" }}>
          © Peddi
        </span>
      </aside>

      <div className="auth-main">
        <div className="auth-card">
          <Link className="small" href="/">
            <Icon name="back" size={14} /> Voltar ao início
          </Link>
          {children}
          {rodape}
        </div>
      </div>
    </div>
  );
}
