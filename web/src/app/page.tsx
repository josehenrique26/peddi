"use client";

import type { CSSProperties, FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { LogoMarca } from "@/components/AuthShell";
import { BadgeStatus } from "@/components/BadgeStatus";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { ProductImage } from "@/components/ProductImage";
import { useToast } from "@/components/ToastProvider";
import { HOME_DO_PERFIL, normalizarPerfil, type Perfil } from "@/lib/auth";
import type { ProdutoRecord } from "@/lib/cardapio";
import { contarItens } from "@/lib/carrinho";
import { PEDIDOS_FALLBACK, type OrderRecord } from "@/lib/demo-orders";
import { brl, codigoPedidoCurto, plural } from "@/lib/format";
import { ESTADOS_PEDIDO } from "@/lib/reports";
import {
  EMPRESA_FALLBACK,
  type EstablishmentRecord,
  isSupabaseConfigured,
  supabase,
} from "@/lib/supabase";
import {
  COLUNAS_ESTABELECIMENTO_PUBLICO,
  PRODUTOS_FALLBACK,
  resolverLojaPorCodigo,
} from "@/services/cardapio";
import { useCarrinho } from "@/stores/cart-store";

const BURGER_ID = "11111111-1111-4111-8111-111111111102";
const LIA_ID = "11111111-1111-4111-8111-111111111103";

// Lojas de demonstração equivalentes ao seedData() do protótipo caso o banco esteja vazio/offline
const LOJAS_FALLBACK: EstablishmentRecord[] = [
  EMPRESA_FALLBACK,
  {
    id: BURGER_ID,
    owner_id: null,
    nome: "Burger Quintal",
    tipo_negocio: "Hamburgueria",
    endereco: "Av. Beira Rio, 880 — Jardim Camélia",
    descricao: "Hambúrgueres artesanais, batata rústica e milkshakes feitos na hora.",
    slug: "burger-quintal",
    logo_url: null,
    cor_marca: "#2E9E5B",
    icone_marca: "🍔",
    taxa_entrega: 500,
    ativo: true,
    codigo_conexao: "BURG731",
  },
  {
    id: LIA_ID,
    owner_id: null,
    nome: "Marmitas da Dona Lia",
    tipo_negocio: "Marmitaria",
    endereco: "Rua do Comércio, 52 — Bairro Novo",
    descricao: "Comida caseira todos os dias. Cadastro temporariamente inativo.",
    slug: "marmitas-dona-lia",
    logo_url: null,
    cor_marca: "#C99700",
    icone_marca: "🍛",
    taxa_entrega: 400,
    ativo: false,
    codigo_conexao: "LIA905",
  },
];

const PRATOS_EXTRAS_FALLBACK: ProdutoRecord[] = [
  {
    id: "33333333-3333-4333-8333-333333333401",
    establishment_id: BURGER_ID,
    category_id: null,
    nome: "Quintal Clássico",
    descricao: "Blend 160 g, queijo prato, alface, tomate e maionese da casa no pão brioche.",
    preco: 2800,
    imagem_url: null,
    icone_emoji: "🍔",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333402",
    establishment_id: BURGER_ID,
    category_id: null,
    nome: "Duplo Cheddar",
    descricao: "Dois blends de 120 g, cheddar cremoso, cebola caramelizada e bacon.",
    preco: 3600,
    imagem_url: null,
    icone_emoji: "🍔",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333403",
    establishment_id: BURGER_ID,
    category_id: null,
    nome: "Batata Rústica",
    descricao: "Batatas com casca, alho e alecrim. Porção para duas pessoas.",
    preco: 1600,
    imagem_url: null,
    icone_emoji: "🍟",
    disponivel: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333404",
    establishment_id: BURGER_ID,
    category_id: null,
    nome: "Limonada Suíça",
    descricao: "Limão, leite condensado e gelo. 500 ml.",
    preco: 1000,
    imagem_url: null,
    icone_emoji: "🥤",
    disponivel: true,
  },
];

const TODOS_PRODUTOS_FALLBACK: ProdutoRecord[] = [
  ...PRODUTOS_FALLBACK,
  ...PRATOS_EXTRAS_FALLBACK,
];

const ESTADOS_FINAIS = new Set([
  "entregue",
  "rejeitado",
  "cancelado",
  "nao_concluido",
]);

const PASSOS_COMO_FUNCIONA = [
  {
    titulo: "Você pede",
    descricao:
      "Escolha o cardápio de uma loja e finalize em poucos toques. O preço sai sempre do cardápio.",
  },
  {
    titulo: "Você acompanha",
    descricao:
      "Recebido, em preparo, pronto e em entrega: cada mudança aparece na sua comanda.",
  },
  {
    titulo: "Você confirma",
    descricao:
      "O entregador só conclui a entrega com o código de 4 dígitos que está com você.",
  },
] as const;

const ETAPAS_COMANDA_EXEMPLO = [
  { rotulo: "Recebido", hora: "19:02", icone: "check", classe: "done" },
  { rotulo: "Em preparo", hora: "19:05", icone: "check", classe: "done" },
  { rotulo: "Pronto", hora: "19:24", icone: "check", classe: "done" },
  { rotulo: "Em entrega", hora: "19:27", icone: "bike", classe: "on" },
  { rotulo: "Entregue", hora: "—", icone: "pin", classe: "" },
] as const;

// Hash determinístico idêntico ao hnum() / coMeta() / onColor() do protótipo
function hnum(s: string): number {
  let acc = 7;
  for (const ch of String(s)) {
    acc = (acc * 31 + ch.charCodeAt(0)) >>> 0;
  }
  return acc;
}

function metaDaLoja(id: string) {
  const h = hnum(id);
  return {
    nota: (4.3 + (h % 7) / 10).toFixed(1).replace(".", ","),
    eta: `${25 + (h % 4) * 5}–${40 + (h % 4) * 5} min`,
  };
}

function corTextoSobreMarca(hex: string): string {
  const limpo = (hex || "#FF6A1A").replace("#", "");
  const n = Number.parseInt(limpo.padEnd(6, "0").slice(0, 6), 16);
  if (Number.isNaN(n)) return "#1B1D22";
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#1B1D22" : "#FFFFFF";
}

function normalizarLoja(raw: Record<string, unknown>): EstablishmentRecord {
  return {
    id: String(raw.id ?? EMPRESA_FALLBACK.id),
    owner_id: (raw.owner_id as string | null) ?? null,
    nome: String(raw.nome || EMPRESA_FALLBACK.nome),
    tipo_negocio: String(raw.tipo_negocio || "Restaurante"),
    endereco: String(raw.endereco || ""),
    descricao: String(raw.descricao ?? ""),
    slug: String(raw.slug || EMPRESA_FALLBACK.slug),
    logo_url: (raw.logo_url as string | null) ?? null,
    cor_marca: String(raw.cor_marca || "#FF6A1A"),
    icone_marca: String(raw.icone_marca || "🍕"),
    taxa_entrega: typeof raw.taxa_entrega === "number" ? raw.taxa_entrega : 0,
    ativo: typeof raw.ativo === "boolean" ? raw.ativo : true,
    codigo_conexao: String(raw.codigo_conexao || ""),
  };
}

function normalizarProduto(raw: Record<string, unknown>): ProdutoRecord {
  return {
    id: String(raw.id),
    establishment_id: String(raw.establishment_id ?? ""),
    category_id: (raw.category_id as string | null) ?? null,
    nome: String(raw.nome || "Produto"),
    descricao: (raw.descricao as string | null) ?? "",
    preco: typeof raw.preco === "number" ? raw.preco : 0,
    imagem_url: (raw.imagem_url as string | null) ?? null,
    icone_emoji: (raw.icone_emoji as string | null) ?? "🍽️",
    disponivel: typeof raw.disponivel === "boolean" ? raw.disponivel : true,
  };
}

interface SessaoHome {
  id: string;
  nome: string;
  role: Perfil;
}

// Rota: / — Tela Home de apresentação do Peddi (identidade "comanda" do protótipo v2)
export default function HomePage() {
  const router = useRouter();
  const { avisar } = useToast();

  const totalItensCarrinho = useCarrinho((state) => contarItens(state.itens));

  const [busca, setBusca] = useState("");
  const [categoriaAtiva, setCategoriaAtiva] = useState("todas");
  const [codigoOuLink, setCodigoOuLink] = useState("");
  const [erroAcessoLoja, setErroAcessoLoja] = useState("");
  const [resolvendoLoja, setResolvendoLoja] = useState(false);
  const [usuario, setUsuario] = useState<SessaoHome | null>(null);

  // Sincroniza o usuário logado para o cabeçalho .nav e o banner de pedido ativo (.oban)
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    async function carregarUsuario() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setUsuario(null);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("nome, role")
        .eq("id", user.id)
        .maybeSingle();

      setUsuario({
        id: user.id,
        nome:
          profile?.nome ||
          user.user_metadata?.nome ||
          user.email?.split("@")[0] ||
          "Usuário",
        role: normalizarPerfil(profile?.role ?? user.user_metadata?.role),
      });
    }

    carregarUsuario();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      carregarUsuario();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // 1) Carrega estabelecimentos usando apenas colunas públicas.
  const {
    data: lojas = [],
    error: erroLojas,
    isLoading: carregandoLojas,
    refetch: recarregarLojas,
  } = useQuery({
    queryKey: ["home-lojas"],
    queryFn: async () => {
      if (!isSupabaseConfigured) return LOJAS_FALLBACK;
      const { data, error } = await supabase
        .from("establishments")
        .select(COLUNAS_ESTABELECIMENTO_PUBLICO)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data.map((row) => normalizarLoja(row as Record<string, unknown>));
    },
  });

  // 2) Carrega produtos disponíveis para a vitrine "Pratos para pedir agora"
  const {
    data: produtos = [],
    error: erroProdutos,
    refetch: recarregarProdutos,
  } = useQuery({
    queryKey: ["home-pratos"],
    queryFn: async () => {
      if (!isSupabaseConfigured) return TODOS_PRODUTOS_FALLBACK;
      const { data, error } = await supabase
        .from("products")
        .select("*");
      if (error) throw error;
      return data.map((row) =>
        normalizarProduto(row as Record<string, unknown>)
      );
    },
  });

  // 3) Indicadores da barra ao vivo ("Agora no Peddi") e eventual pedido em andamento do cliente
  const { data: resumoVivo } = useQuery({
    queryKey: ["home-resumo-vivo", usuario?.id, usuario?.role],
    queryFn: async () => {
      if (!isSupabaseConfigured) {
        const ativosDemo = PEDIDOS_FALLBACK.filter(
          (p) => !ESTADOS_FINAIS.has(p.status)
        );
        return {
          pedidosEmAndamento: ativosDemo.length,
          entregadoresAtivos: 4,
          meuPedidoAtivo: null as OrderRecord | null,
        };
      }

      const [resPedidos, resEntregadores, resMeuPedido] = await Promise.all([
        supabase
          .from("orders")
          .select("id", { count: "exact", head: true })
          .in("status", [
            "recebido",
            "em_preparo",
            "pronto",
            "saiu_para_entrega",
          ]),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "entregador")
          .eq("ativo", true),
        usuario?.role === "cliente"
          ? supabase
              .from("orders")
              .select("*")
              .eq("client_id", usuario.id)
              .in("status", [
                "recebido",
                "em_preparo",
                "pronto",
                "saiu_para_entrega",
              ])
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      return {
        pedidosEmAndamento: resPedidos.count ?? 6,
        entregadoresAtivos:
          resEntregadores.count && resEntregadores.count > 0
            ? resEntregadores.count
            : 4,
        meuPedidoAtivo: (resMeuPedido.data as OrderRecord | null) ?? null,
      };
    },
    refetchInterval: 10000,
  });

  const mapaLojas = useMemo(() => {
    const m = new Map<string, EstablishmentRecord>();
    for (const l of lojas) m.set(l.id, l);
    return m;
  }, [lojas]);

  const categoriasNegocio = useMemo(() => {
    const vistas = new Set<string>();
    const resultado: { nome: string; emoji: string }[] = [];
    for (const l of lojas) {
      if (l.tipo_negocio && !vistas.has(l.tipo_negocio)) {
        vistas.add(l.tipo_negocio);
        resultado.push({
          nome: l.tipo_negocio,
          emoji: l.icone_marca || "🍽️",
        });
      }
    }
    return resultado;
  }, [lojas]);

  const termo = busca.trim().toLowerCase();

  // Filtra lojas igual ao hit() do viewLanding() do protótipo
  const lojasFiltradas = useMemo(() => {
    return lojas
      .filter((c) => {
        const bateCategoria =
          categoriaAtiva === "todas" || c.tipo_negocio === categoriaAtiva;
        if (!bateCategoria) return false;
        if (!termo) return true;
        const bateTextoLoja = [c.nome, c.tipo_negocio, c.descricao].some((t) =>
          String(t || "")
            .toLowerCase()
            .includes(termo)
        );
        if (bateTextoLoja) return true;
        return produtos.some(
          (p) =>
            p.establishment_id === c.id &&
            p.nome.toLowerCase().includes(termo)
        );
      })
      .sort((a, b) => Number(b.ativo) - Number(a.ativo));
  }, [lojas, produtos, categoriaAtiva, termo]);

  // Filtra os até 10 pratos em destaque de lojas abertas (igual a dishes em viewLanding)
  const pratosEmDestaque = useMemo(() => {
    return produtos
      .filter((p) => {
        if (!p.disponivel) return false;
        const loja = p.establishment_id
          ? mapaLojas.get(p.establishment_id)
          : lojas[0];
        if (!loja || !loja.ativo) return false;
        if (
          categoriaAtiva !== "todas" &&
          loja.tipo_negocio !== categoriaAtiva
        ) {
          return false;
        }
        if (termo && !p.nome.toLowerCase().includes(termo)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => hnum(a.id) - hnum(b.id))
      .slice(0, 10);
  }, [produtos, mapaLojas, lojas, categoriaAtiva, termo]);

  const qtdLojasAbertas = lojas.filter((c) => c.ativo).length;
  const qtdPedidosAndamento = resumoVivo?.pedidosEmAndamento ?? 6;
  const qtdEntregadoresAtivos = resumoVivo?.entregadoresAtivos ?? 4;
  const meuPedidoAtivo = resumoVivo?.meuPedidoAtivo ?? null;

  function limparFiltros() {
    setCategoriaAtiva("todas");
    setBusca("");
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setUsuario(null);
    avisar("Você saiu da conta.", "info");
    router.refresh();
  }

  // Resolve o slug publicamente ou verifica o código sem expor a coluna protegida.
  async function handleAbrirPorLinkOuCodigo(e: FormEvent) {
    e.preventDefault();
    const bruto = codigoOuLink.trim();
    if (!bruto) {
      setErroAcessoLoja("Informe o link ou o código da empresa.");
      return;
    }

    const slugExtraido = bruto
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/[?#].*$/, "")
      .replace(/\/+$/, "")
      .split("/")
      .pop();

    setResolvendoLoja(true);
    let encontrada:
      | Pick<EstablishmentRecord, "nome" | "slug" | "ativo">
      | undefined;
    try {
      encontrada = lojas.find((loja) => loja.slug.toLowerCase() === slugExtraido);
      if (!encontrada) encontrada = (await resolverLojaPorCodigo(bruto)) ?? undefined;
    } catch (error) {
      setErroAcessoLoja(
        error instanceof Error
          ? error.message
          : "Não foi possível consultar a loja. Tente novamente.",
      );
      setResolvendoLoja(false);
      return;
    }
    setResolvendoLoja(false);

    if (!encontrada) {
      setErroAcessoLoja(
        "Não encontramos nenhuma empresa com esse link ou código. Confira com o estabelecimento e tente de novo."
      );
      return;
    }

    if (!encontrada.ativo) {
      setErroAcessoLoja(
        `${encontrada.nome} está inativa no momento e não recebe pedidos pelo Peddi.`
      );
      return;
    }

    setErroAcessoLoja("");
    router.push(`/cardapio?empresa=${encodeURIComponent(encontrada.slug)}`);
  }

  return (
    <div className="landing">
      {/* Cabeçalho da Home (.nav do protótipo) */}
      <header className="nav">
        <div className="container in">
          <Link href="/" className="logo">
            <LogoMarca />
            <span>Peddi</span>
          </Link>

          <span className="loc">
            <Icon name="pin" size={16} />
            Entregando em João Pessoa, PB
          </span>

          <span className="grow" />

          {totalItensCarrinho > 0 ? (
            <Link
              className="btn btn-ghost btn-sm cartlink"
              href="/carrinho"
              aria-label={`Carrinho, ${totalItensCarrinho} ${plural(
                totalItensCarrinho,
                "item",
                "itens"
              )}`}
            >
              <Icon name="cart" size={16} />
              <span className="cnt">{totalItensCarrinho}</span>
            </Link>
          ) : null}

          {usuario ? (
            <>
              <Link
                className="btn btn-ghost btn-sm"
                href={
                  usuario.role === "cliente"
                    ? "/pedidos"
                    : HOME_DO_PERFIL[usuario.role]
                }
                aria-label={
                  usuario.role === "cliente" ? "Meus pedidos" : "Meu painel"
                }
              >
                <Icon
                  name={usuario.role === "cliente" ? "receipt" : "grid"}
                  size={16}
                />
                <span>
                  {usuario.role === "cliente" ? "Meus pedidos" : "Meu painel"}
                </span>
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleLogout}
                aria-label="Sair"
              >
                <Icon name="x" size={15} />
                <span>Sair</span>
              </button>
            </>
          ) : (
            <>
              <Link className="btn btn-ghost btn-sm" href="/login">
                <span>Entrar</span>
              </Link>
              <Link className="btn btn-primary btn-sm" href="/cadastro">
                <span>Criar conta</span>
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero com borda picotada e comanda animada */}
      <section className="hero3" aria-labelledby="h-hero">
        <div className="container in">
          <div>
            <h1 id="h-hero">Da cozinha até a sua porta, passo a passo.</h1>
            <p className="lead">
              Peça direto de quem cozinha, acompanhe cada etapa e só conclua
              quando o código bater.
            </p>
            <div className="sbox">
              <label className="sr" htmlFor="home-q">
                Buscar restaurante ou prato
              </label>
              <Icon name="search" size={20} />
              <input
                id="home-q"
                type="search"
                placeholder="Buscar restaurante ou prato"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>

          <aside
            className="ticket anim"
            aria-label="Exemplo de acompanhamento de pedido"
          >
            <div className="row2">
              <div>
                <div className="muted small">Comanda de exemplo</div>
                <div
                  className="strong"
                  style={{ fontFamily: "var(--font-d)", fontSize: "1.25rem" }}
                >
                  PED-1042
                </div>
              </div>
              <span className="badge b-orange">
                <Icon name="bike" size={14} />
                Em entrega
              </span>
            </div>

            <div className="perf" />

            <ol className="ladder">
              {ETAPAS_COMANDA_EXEMPLO.map((etapa, idx) => (
                <li
                  key={etapa.rotulo}
                  className={etapa.classe}
                  style={{ "--i": idx } as CSSProperties}
                >
                  <span className="dot">
                    <Icon name={etapa.icone} size={14} />
                  </span>
                  {etapa.rotulo}
                  <span className="t">{etapa.hora}</span>
                </li>
              ))}
            </ol>

            <div className="perf" />

            <div className="row2">
              <span className="muted small">Código de entrega</span>
              <span className="digits">
                {["4", "8", "2", "7"].map((digito, idx) => (
                  <b key={idx} style={{ "--i": idx } as CSSProperties}>
                    {digito}
                  </b>
                ))}
              </span>
            </div>
          </aside>
        </div>
      </section>

      {/* Conteúdo principal */}
      <div className="container">
        {/* Barra de atividade ao vivo */}
        <div className="live" role="status">
          <span className="dot" aria-hidden="true" />
          <b>Agora no Peddi</b>
          <span>
            {qtdLojasAbertas}{" "}
            {plural(qtdLojasAbertas, "loja aberta", "lojas abertas")}
          </span>
          <span>
            {qtdPedidosAndamento}{" "}
            {plural(
              qtdPedidosAndamento,
              "pedido em andamento",
              "pedidos em andamento"
            )}
          </span>
          <span>
            {qtdEntregadoresAtivos}{" "}
            {plural(
              qtdEntregadoresAtivos,
              "entregador ativo",
              "entregadores ativos"
            )}
          </span>
        </div>

        {/* Atalho caso o cliente autenticado tenha um pedido em andamento */}
        {meuPedidoAtivo ? (
          <Link className="oban" href={`/pedidos/${meuPedidoAtivo.id}`}>
            <Icon name="bike" size={22} />
            <div>
              <strong>
                Seu pedido {codigoPedidoCurto(meuPedidoAtivo)} está{" "}
                {(
                  ESTADOS_PEDIDO[meuPedidoAtivo.status]?.rotulo ||
                  meuPedidoAtivo.status
                ).toLowerCase()}
              </strong>
              <span className="small muted">
                {(meuPedidoAtivo.establishment_id &&
                  mapaLojas.get(meuPedidoAtivo.establishment_id)?.nome) ||
                  "Acompanhamento ao vivo"}{" "}
                · toque para acompanhar
              </span>
            </div>
            <BadgeStatus status={meuPedidoAtivo.status} />
          </Link>
        ) : null}

        {/* Pílulas de filtro por tipo de negócio */}
        <div className="pills" role="group" aria-label="Categorias">
          <button
            type="button"
            className="pill"
            aria-pressed={categoriaAtiva === "todas"}
            onClick={() => setCategoriaAtiva("todas")}
          >
            <span aria-hidden="true">🍽️</span>
            Tudo
          </button>
          {categoriasNegocio.map((cat) => (
            <button
              key={cat.nome}
              type="button"
              className="pill"
              aria-pressed={categoriaAtiva === cat.nome}
              onClick={() => setCategoriaAtiva(cat.nome)}
            >
              <span aria-hidden="true">{cat.emoji}</span>
              {cat.nome}
            </button>
          ))}
        </div>

        {/* Grade de Lojas em formato de comanda picotada */}
        <h2 style={{ marginTop: 14 }}>Lojas</h2>
        {carregandoLojas ? (
          <p className="muted" role="status">Carregando lojas...</p>
        ) : erroLojas ? (
          <EmptyState
            icone="alert"
            titulo="Não foi possível carregar as lojas"
            descricao="Verifique a conexão com o Supabase e tente novamente."
            acao={
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => void recarregarLojas()}
              >
                Tentar novamente
              </button>
            }
          />
        ) : lojasFiltradas.length > 0 ? (
          <div className="rgrid">
            {lojasFiltradas.map((loja) => {
              const meta = metaDaLoja(loja.id);
              const corTexto = corTextoSobreMarca(loja.cor_marca);

              return (
                <Link
                  key={loja.id}
                  className={`scard ${loja.ativo ? "" : "off"}`.trim()}
                  href={`/cardapio?empresa=${encodeURIComponent(loja.slug)}`}
                >
                  <div
                    className="top"
                    style={{ background: loja.cor_marca, color: corTexto }}
                  >
                    <span className="em" aria-hidden="true">
                      {loja.icone_marca || "🍕"}
                    </span>
                    <div>
                      <h3>{loja.nome}</h3>
                      <span className="cat2">
                        {loja.tipo_negocio}
                        {loja.ativo ? "" : " · fechado agora"}
                      </span>
                    </div>
                  </div>
                  <div className="cut" />
                  <div className="bot">
                    <span className="rate" aria-label={`Nota ${meta.nota}`}>
                      ★ {meta.nota}
                    </span>
                    <span>{meta.eta}</span>
                    <span className="fee">
                      {loja.taxa_entrega > 0
                        ? `Entrega ${brl(loja.taxa_entrega)}`
                        : "Entrega grátis"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div style={{ margin: "12px 0 30px" }}>
            <EmptyState
              icone="search"
              titulo={lojas.length ? "Nada encontrado" : "Nenhuma loja cadastrada"}
              descricao={
                lojas.length
                  ? "Nenhuma loja corresponde à busca ou à categoria."
                  : "Ainda não há estabelecimentos disponíveis no Peddi."
              }
              acao={
                lojas.length ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={limparFiltros}
                  >
                    Limpar filtros
                  </button>
                ) : null
              }
            />
          </div>
        )}

        {/* Vitrine horizontal de Pratos para pedir agora */}
        {erroProdutos ? (
          <div className="banner bn-danger" role="alert">
            <span>Não foi possível carregar os pratos em destaque.</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void recarregarProdutos()}
            >
              Tentar novamente
            </button>
          </div>
        ) : pratosEmDestaque.length > 0 ? (
          <>
            <h2>Pratos para pedir agora</h2>
            <div className="dscroll">
              {pratosEmDestaque.map((prato) => {
                const loja =
                  (prato.establishment_id &&
                    mapaLojas.get(prato.establishment_id)) ||
                  lojas[0];

                return (
                  <Link
                    key={prato.id}
                    className="dcard"
                    href={`/cardapio?empresa=${encodeURIComponent(loja.slug)}`}
                  >
                    <ProductImage
                      nome={prato.nome}
                      imagemUrl={prato.imagem_url}
                      emoji={prato.icone_emoji}
                      referenciaCor={prato.category_id || prato.nome}
                    />
                    <div className="db">
                      <div className="strong small">{prato.nome}</div>
                      <div className="muted small">{loja.nome}</div>
                      <div className="strong" style={{ marginTop: 4 }}>
                        {brl(prato.preco)}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        ) : null}

        {/* Seção: Entrega só termina com o seu código */}
        <section className="how" aria-labelledby="h-how">
          <h2 id="h-how">Entrega só termina com o seu código</h2>
          <ol className="steps">
            {PASSOS_COMO_FUNCIONA.map((passo, idx) => (
              <li key={passo.titulo}>
                <span className="n" aria-hidden="true">
                  {idx + 1}
                </span>
                <h3>{passo.titulo}</h3>
                <p className="muted">{passo.descricao}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Banners de convite para Estabelecimento e Entregador */}
        <div className="promo">
          <Link className="p1" href="/cadastro?role=empresa">
            <h3>Tem um restaurante?</h3>
            <p>
              Monte o cardápio, defina a taxa fixa e receba pedidos sem
              comissão.
            </p>
          </Link>
          <Link className="p2" href="/cadastro?role=entregador">
            <h3>Quer fazer entregas?</h3>
            <p>
              Entre com o telefone que a loja cadastrou e monte viagens de até 3
              pedidos.
            </p>
          </Link>
        </div>

        {/* Acesso rápido por link ou código da loja */}
        <section className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 4 }}>
            Tem o link ou o código de uma loja?
          </h3>
          <form onSubmit={handleAbrirPorLinkOuCodigo} noValidate>
            <div className="access-row">
              <div className="field">
                <label className="sr" htmlFor="f-ref">
                  Link ou código da loja
                </label>
                <input
                  id="f-ref"
                  name="ref"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="peddi.app/forno-da-vila ou BURG731"
                  aria-invalid={Boolean(erroAcessoLoja)}
                  aria-describedby="e-ref"
                  value={codigoOuLink}
                  disabled={resolvendoLoja}
                  onChange={(e) => {
                    setCodigoOuLink(e.target.value);
                    if (erroAcessoLoja) setErroAcessoLoja("");
                  }}
                />
                <p className="err" id="e-ref" role="alert">
                  {erroAcessoLoja}
                </p>
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ alignSelf: "flex-start" }}
                disabled={resolvendoLoja}
              >
                {resolvendoLoja ? "Buscando..." : "Abrir cardápio"}
              </button>
            </div>
          </form>
        </section>

        {/* Rodapé institucional com atalhos diretos para os painéis */}
        <footer className="sitefoot">
          <span>© Peddi · pedidos e entregas para negócios de alimentação</span>
          <span className="grow" />
          <div className="row" style={{ gap: 8 }}>
            <Link href="/cardapio" className="btn btn-ghost btn-sm">
              <Icon name="bag" size={14} /> Cardápio
            </Link>
            <Link href="/admin/dashboard" className="btn btn-ghost btn-sm">
              <Icon name="store" size={14} /> Painel da Loja
            </Link>
            <Link
              href="/entregador/disponiveis"
              className="btn btn-ghost btn-sm"
            >
              <Icon name="bike" size={14} /> Entregador
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
