// Regras de autenticação compartilhadas entre Login, Cadastro, Middleware e o aviso de acesso.

export type Perfil = "cliente" | "empresa" | "entregador";

/** Painel inicial de cada perfil (equivale ao homeOf() do protótipo). */
export const HOME_DO_PERFIL: Record<Perfil, string> = {
  cliente: "/cardapio",
  empresa: "/admin/dashboard",
  entregador: "/entregador/disponiveis",
};

/** Nome amigável do perfil, usado nos avisos "Esta área é para...". */
export const NOME_DO_PERFIL: Record<Perfil, string> = {
  cliente: "Cliente",
  empresa: "Estabelecimento",
  entregador: "Entregador",
};

/** Qual perfil é dono de cada área protegida. `null` = rota pública. */
export function perfilDaRota(pathname: string): Perfil | null {
  if (pathname === "/area-cliente") return "cliente";
  if (pathname.startsWith("/cardapio")) return "cliente";
  if (pathname.startsWith("/admin")) return "empresa";
  if (pathname.startsWith("/entregador")) return "entregador";
  if (pathname.startsWith("/pedidos") || pathname.startsWith("/checkout")) return "cliente";
  return null;
}

export function normalizarPerfil(valor: unknown): Perfil {
  return valor === "empresa" || valor === "entregador" ? valor : "cliente";
}

/** Aceita só caminhos internos no ?redirectTo= (evita redirecionar para outro site). */
export function destinoSeguro(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  if (next.startsWith("/login") || next.startsWith("/cadastro") || next.startsWith("/acesso")) return null;
  return next;
}

export const SENHA_DEMO = "peddi123";

export interface ContaDemo {
  rotulo: string;
  email: string;
  nome: string;
  telefone: string;
  role: Perfil;
  nomeEmpresa?: string;
}

/** Contas de demonstração do protótipo (seedUsers). Todas usam a senha peddi123. */
export const CONTAS_DEMO: ContaDemo[] = [
  { rotulo: "Cliente", email: "ana@peddi.app", nome: "Ana Beatriz Lima", telefone: "(83) 90000-0101", role: "cliente" },
  {
    rotulo: "Estabelecimento",
    email: "forno@peddi.app",
    nome: "Forno da Vila",
    telefone: "(83) 98800-0100",
    role: "empresa",
    nomeEmpresa: "Forno da Vila",
  },
  { rotulo: "Entregador", email: "rafael@peddi.app", nome: "Rafael Mota", telefone: "(83) 98800-0011", role: "entregador" },
];
