"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  EMPRESA_FALLBACK,
  EMPRESA_VAZIA,
  isSupabaseConfigured,
  obterEmpresaAtual,
  supabase,
} from "@/lib/supabase";
import { PEDIDOS_FALLBACK, type OrderRecord } from "@/lib/demo-orders";
import {
  brl,
  codigoPedidoCurto,
  paraTimestamp,
  plural,
  quando,
} from "@/lib/format";
import {
  aReceber,
  contarPorEstado,
  entreguesHoje,
  faturamentoDeHoje,
  pedidosDeHoje,
  serieDePedidos,
} from "@/lib/reports";
import { BadgeStatus } from "@/components/BadgeStatus";
import { BarChart } from "@/components/BarChart";
import { Icon } from "@/components/Icon";
import { useAdminShell } from "@/components/AdminShellContext";

const NOME_PERIODO: Record<"dia" | "semana" | "mes", string> = {
  dia: "hoje, por hora",
  semana: "últimos 7 dias",
  mes: "últimos 30 dias",
};

interface AtividadeItem {
  id: string;
  pedido: OrderRecord;
  estado: string;
  autor: string;
  em: string;
}

function extrairAtividadesRecentes(
  pedidos: OrderRecord[],
  limite = 8
): AtividadeItem[] {
  const lista: AtividadeItem[] = [];

  for (const pedido of pedidos) {
    const hist = pedido.order_history || [];
    if (hist.length > 0) {
      for (const ev of hist) {
        lista.push({
          id: ev.id,
          pedido,
          estado: ev.para_status,
          autor: ev.autor_rotulo || "Sistema",
          em: ev.alterado_em,
        });
      }
    } else {
      lista.push({
        id: `ev_${pedido.id}`,
        pedido,
        estado: pedido.status,
        autor: pedido.status === "recebido" ? "Cliente" : "Estabelecimento",
        em: pedido.created_at,
      });
    }
  }

  return lista
    .sort((a, b) => paraTimestamp(b.em) - paraTimestamp(a.em))
    .slice(0, limite);
}

// Rota: /admin/dashboard — Dashboard completo da empresa (replica vanilla/admin.html e admin-dashboard.js)
export default function AdminDashboardPage() {
  const { abrirMenuMovel } = useAdminShell();
  const [periodo, setPeriodo] = useState<"dia" | "semana" | "mes">("dia");
  const [visao, setVisao] = useState<"grafico" | "tabela">("grafico");

  const { data: empresa = isSupabaseConfigured ? EMPRESA_VAZIA : EMPRESA_FALLBACK } = useQuery({
    queryKey: ["empresa-atual"],
    queryFn: obterEmpresaAtual,
  });

  const { data: pedidos = [], isLoading } = useQuery<OrderRecord[]>({
    queryKey: ["dashboard-pedidos", empresa.id],
    enabled: !isSupabaseConfigured || Boolean(empresa.id),
    queryFn: async () => {
      if (!isSupabaseConfigured) return PEDIDOS_FALLBACK;
      if (!empresa.id) return [];

      const { data, error } = await supabase
        .from("orders")
        .select("*, order_history(*)")
        .eq("establishment_id", empresa.id)
        .order("created_at", { ascending: false });

      if (error) {
        const { data: basico, error: errBasico } = await supabase
          .from("orders")
          .select("*")
          .eq("establishment_id", empresa.id)
          .order("created_at", { ascending: false });
        if (errBasico) return [];
        return (basico as OrderRecord[]) || [];
      }

      return (data as OrderRecord[]) || [];
    },
    refetchInterval: 5000,
  });

  const faturamentoDia = faturamentoDeHoje(pedidos);
  const valorAReceber = aReceber(pedidos);
  const feitosHoje = pedidosDeHoje(pedidos).length;
  const entreguesDia = entreguesHoje(pedidos).length;
  const filaRecebidos = contarPorEstado(pedidos, "recebido");
  const filaPreparo = contarPorEstado(pedidos, "em_preparo");
  const filaProntos = contarPorEstado(pedidos, "pronto");
  const filaEntrega = contarPorEstado(pedidos, "saiu_para_entrega");

  const baldes = serieDePedidos(pedidos, periodo);
  const totalGrafico = baldes.reduce((soma, b) => soma + b.pedidos, 0);
  const atividades = extrairAtividadesRecentes(pedidos, 8);

  return (
    <>
      <div className="adm-top">
        <button
          className="icon-btn burger"
          id="abrir-menu"
          type="button"
          aria-label="Abrir menu"
          onClick={abrirMenuMovel}
        >
          <Icon name="menu" size={20} />
        </button>
        <h1 className="grow">Dashboard</h1>
        <div className="atalhos">
          <Link className="btn btn-primary btn-sm" href="/admin/cardapio">
            <Icon name="plus" size={15} /> Novo produto
          </Link>
          <Link className="btn btn-ghost btn-sm" href="/admin/pedidos">
            <Icon name="receipt" size={15} /> Pedidos
          </Link>
          <Link className="btn btn-ghost btn-sm" href="/admin/entregadores">
            <Icon name="bike" size={15} /> Entregadores
          </Link>
        </div>
      </div>

      {/* Banner de aviso caso a empresa esteja inativa */}
      {!empresa.ativo ? (
        <div className="banner bn-err" id="aviso-inativa" role="status">
          <Icon name="ban" size={20} />
          <div>
            <strong>Empresa inativa.</strong> Novos pedidos estão bloqueados.
            Reative em <Link href="/admin/config">Configurações</Link>.
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="panel muted">Carregando indicadores do estabelecimento...</div>
      ) : (
        <>
          {/* 1. Os 7 Cards de KPI do Dia (idênticos ao Vanilla) */}
          <section aria-labelledby="h-cards">
            <h2 className="sr" id="h-cards">
              Resumo do dia
            </h2>
            <div className="kpis" id="kpis">
              <Link className="kpi money" href="/admin/pedidos">
                <span className="l">
                  <Icon name="bag" size={16} /> Faturamento do dia
                </span>
                <span className="v" data-kpi="faturamento">
                  {brl(faturamentoDia)}
                </span>
                <span className="muted small" data-kpi="faturamento-legenda">
                  A receber: {brl(valorAReceber)}
                </span>
              </Link>

              <Link className="kpi" href="/admin/pedidos">
                <span className="l">
                  <Icon name="receipt" size={16} /> Pedidos feitos
                </span>
                <span className="v" data-kpi="feitos">
                  {feitosHoje}
                </span>
                <span className="muted small">hoje</span>
              </Link>

              <Link className="kpi" href="/admin/pedidos">
                <span className="l">
                  <Icon name="check" size={16} /> Entregues
                </span>
                <span className="v" data-kpi="entregues">
                  {entreguesDia}
                </span>
                <span className="muted small">hoje</span>
              </Link>

              <Link className="kpi" href="/admin/pedidos">
                <span className="l">
                  <Icon name="inbox" size={16} /> Recebidos
                </span>
                <span className="v" data-kpi="recebidos">
                  {filaRecebidos}
                </span>
                <span className="muted small">aguardando aceite</span>
              </Link>

              <Link className="kpi" href="/admin/pedidos">
                <span className="l">
                  <Icon name="clock" size={16} /> Em preparo
                </span>
                <span className="v" data-kpi="preparo">
                  {filaPreparo}
                </span>
                <span className="muted small">na cozinha</span>
              </Link>

              <Link className="kpi" href="/admin/pedidos">
                <span className="l">
                  <Icon name="checkc" size={16} /> Prontos
                </span>
                <span className="v" data-kpi="prontos">
                  {filaProntos}
                </span>
                <span className="muted small">aguardando entregador</span>
              </Link>

              <Link className="kpi" href="/admin/pedidos">
                <span className="l">
                  <Icon name="bike" size={16} /> Em entrega
                </span>
                <span className="v" data-kpi="entrega">
                  {filaEntrega}
                </span>
                <span className="muted small">a caminho</span>
              </Link>
            </div>
          </section>

          {/* 2. Gráfico e Tabela de Intensidade de Pedidos */}
          <section className="panel chart-panel" aria-labelledby="h-grafico">
            <div className="panel-hd">
              <div>
                <h3 id="h-grafico">Intensidade de pedidos</h3>
                <span className="muted small" id="resumo-grafico">
                  {totalGrafico} {plural(totalGrafico, "pedido", "pedidos")} ·{" "}
                  {NOME_PERIODO[periodo]}
                </span>
              </div>

              <div className="chart-ctrl">
                <div
                  className="seg"
                  role="group"
                  aria-label="Período do gráfico"
                  id="periodo"
                >
                  <button
                    type="button"
                    aria-pressed={periodo === "dia"}
                    onClick={() => setPeriodo("dia")}
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    aria-pressed={periodo === "semana"}
                    onClick={() => setPeriodo("semana")}
                  >
                    7 dias
                  </button>
                  <button
                    type="button"
                    aria-pressed={periodo === "mes"}
                    onClick={() => setPeriodo("mes")}
                  >
                    30 dias
                  </button>
                </div>

                <div
                  className="seg"
                  role="group"
                  aria-label="Forma de exibição"
                  id="visao"
                >
                  <button
                    type="button"
                    aria-pressed={visao === "grafico"}
                    onClick={() => setVisao("grafico")}
                  >
                    Gráfico
                  </button>
                  <button
                    type="button"
                    aria-pressed={visao === "tabela"}
                    onClick={() => setVisao("tabela")}
                  >
                    Tabela
                  </button>
                </div>
              </div>
            </div>

            {visao === "grafico" ? (
              <BarChart
                baldes={baldes}
                descricao="Gráfico de colunas com a quantidade de pedidos por intervalo. A tabela traz os mesmos números."
              />
            ) : (
              <div className="chart-table-wrap" id="tabela">
                <table className="tbl chart-table">
                  <caption className="sr">
                    Pedidos por intervalo — {NOME_PERIODO[periodo]}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Intervalo</th>
                      <th scope="col">Pedidos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {baldes
                      .filter((b) => !b.futuro)
                      .map((b, idx) => (
                        <tr key={`${b.inicio}-${idx}`}>
                          <td data-label="Intervalo">{b.titulo}</td>
                          <td data-label="Pedidos">{b.pedidos}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 3. Feed de Atividade Recente */}
          <section className="panel" aria-labelledby="h-atividade">
            <div className="panel-hd">
              <h3 id="h-atividade">Atividade recente</h3>
              <Link className="small" id="ver-pedidos" href="/admin/pedidos">
                Ver pedidos
              </Link>
            </div>

            <div id="atividade">
              {atividades.length === 0 ? (
                <div className="empty">
                  <span className="ico-wrap">
                    <Icon name="clock" size={24} />
                  </span>
                  <h3>Nenhuma atividade</h3>
                  <p>As movimentações dos pedidos aparecem aqui.</p>
                </div>
              ) : (
                <ul className="feed">
                  {atividades.map((item) => {
                    const cod = codigoPedidoCurto(item.pedido);
                    return (
                      <li key={item.id}>
                        <BadgeStatus status={item.estado} />
                        <div className="grow">
                          <Link
                            className="oid"
                            href={`/admin/pedidos?pedido=${encodeURIComponent(
                              item.pedido.id
                            )}`}
                          >
                            {cod}
                          </Link>
                          <span className="muted">
                            {" "}
                            · {item.pedido.nome_cliente}
                          </span>
                          <div className="muted small">
                            {quando(item.em)} · {item.autor}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}
