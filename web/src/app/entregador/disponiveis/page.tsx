"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import {
  useIniciarViagem,
  usePedidosDisponiveis,
  useViagemAtiva,
} from "@/hooks/useEntregador";
import { brl, codigoPedidoCurto, plural, quando } from "@/lib/format";
import {
  LIMITE_PEDIDOS_VIAGEM,
  paradaEstaFinalizada,
} from "@/services/entregas";

// RF-ENT-11 (#210): Pedidos prontos com privacidade ativa, seleção de até 3 e início atômico via RPC
export default function EntregadorDisponiveisPage() {
  const router = useRouter();
  const { avisar } = useToast();
  const [selecionados, setSelecionados] = useState<string[]>([]);

  const {
    data: pedidosProntos = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = usePedidosDisponiveis();

  const { data: viagemAtiva, isLoading: carregandoViagem } = useViagemAtiva();
  const iniciarViagemMutation = useIniciarViagem();

  // Mantém apenas IDs que continuam disponíveis na lista atual
  const selecionadosValidos = useMemo(() => {
    const idsDisponiveis = new Set(pedidosProntos.map((p) => p.id));
    return selecionados.filter((id) => idsDisponiveis.has(id));
  }, [pedidosProntos, selecionados]);

  const possuiViagemAtiva = Boolean(viagemAtiva);
  const limiteAtingido = selecionadosValidos.length >= LIMITE_PEDIDOS_VIAGEM;

  const totalParadasAtivas = viagemAtiva?.paradas.length ?? 0;
  const paradasConcluidas = viagemAtiva
    ? viagemAtiva.paradas.filter((p) => paradaEstaFinalizada(p.status)).length
    : 0;

  function toggleSelecao(id: string) {
    if (possuiViagemAtiva) {
      avisar(
        "Você já possui uma viagem em andamento. Conclua a rota atual antes de pegar novos pedidos.",
        "err"
      );
      return;
    }

    if (selecionadosValidos.includes(id)) {
      setSelecionados(selecionadosValidos.filter((item) => item !== id));
      return;
    }

    if (selecionadosValidos.length >= LIMITE_PEDIDOS_VIAGEM) {
      avisar(
        `Limite atingido: você pode selecionar no máximo ${LIMITE_PEDIDOS_VIAGEM} pedidos por viagem.`,
        "info"
      );
      return;
    }

    setSelecionados([...selecionadosValidos, id]);
  }

  async function handleIniciarViagem() {
    if (possuiViagemAtiva) {
      avisar("Conclua sua viagem atual antes de iniciar uma nova.", "err");
      return;
    }

    if (selecionadosValidos.length === 0) {
      avisar("Selecione pelo menos 1 pedido pronto para iniciar a viagem.", "info");
      return;
    }

    try {
      await iniciarViagemMutation.mutateAsync(selecionadosValidos);
      setSelecionados([]);
      avisar("Viagem iniciada! Endereços completos liberados na rota.", "ok");
      router.push("/entregador/viagem");
    } catch (err: unknown) {
      const mensagem =
        err instanceof Error
          ? err.message
          : "Não foi possível reservar os pedidos selecionados.";
      avisar(mensagem, "err");
      setSelecionados([]);
    }
  }

  return (
    <div className="space-y-6">
      {/* Banner de bloqueio de viagem simultânea (RF-ENT-08) */}
      {possuiViagemAtiva && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-300 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Icon name="alert" size={20} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-amber-900">
                Você já possui uma viagem em andamento
              </h2>
              <p className="text-sm text-amber-800 mt-0.5">
                Progresso atual: <strong>{paradasConcluidas} de {totalParadasAtivas}</strong>{" "}
                {plural(totalParadasAtivas, "parada concluída", "paradas concluídas")}. Encerre
                todas as entregas antes de iniciar uma nova viagem.
              </p>
            </div>
          </div>

          <Link
            href="/entregador/viagem"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm rounded-xl transition shrink-0"
          >
            <Icon name="route" size={16} />
            <span>Ir para viagem atual</span>
          </Link>
        </div>
      )}

      {/* Cabeçalho e botão de ação */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
            Pedidos Prontos
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Selecione até {LIMITE_PEDIDOS_VIAGEM} pedidos para reservar de forma atômica e iniciar sua rota.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-bold text-sm rounded-xl transition disabled:opacity-60"
            title="Atualizar lista de pedidos prontos"
          >
            <Icon name="refresh" size={16} />
            <span className="hidden sm:inline">Atualizar</span>
          </button>

          <button
            type="button"
            onClick={handleIniciarViagem}
            disabled={
              possuiViagemAtiva ||
              carregandoViagem ||
              selecionadosValidos.length === 0 ||
              iniciarViagemMutation.isPending
            }
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold text-sm rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition shadow"
          >
            <Icon name="bike" size={17} />
            <span>
              {iniciarViagemMutation.isPending
                ? "Reservando pedidos..."
                : `Iniciar Viagem (${selecionadosValidos.length}/${LIMITE_PEDIDOS_VIAGEM})`}
            </span>
          </button>
        </div>
      </div>

      {/* Aviso informativo de privacidade */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs sm:text-sm text-blue-900 flex items-center gap-2.5">
        <Icon name="info" size={17} className="text-blue-600 shrink-0" />
        <span>
          Por privacidade, apenas <strong>número, bairro, quantidade de itens e valor</strong> são
          exibidos aqui. Nome, telefone e endereço completo são liberados ao iniciar a viagem.
        </span>
      </div>

      {/* Conteúdo principal */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white p-5 rounded-2xl border border-gray-200 animate-pulse space-y-3"
            >
              <div className="h-4 w-24 bg-gray-200 rounded" />
              <div className="h-6 w-40 bg-gray-200 rounded" />
              <div className="h-4 w-32 bg-gray-100 rounded" />
              <div className="h-5 w-20 bg-gray-200 rounded" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-bold text-red-700">
            {error instanceof Error ? error.message : "Erro ao carregar pedidos prontos."}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-4 py-2 bg-red-600 text-white font-bold text-sm rounded-xl hover:bg-red-700 transition"
          >
            Tentar novamente
          </button>
        </div>
      ) : pedidosProntos.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-gray-200 text-center space-y-2 shadow-sm">
          <div className="w-12 h-12 mx-auto rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
            <Icon name="inbox" size={24} />
          </div>
          <h2 className="text-lg font-bold text-gray-900">
            Nenhum pedido pronto no momento
          </h2>
          <p className="text-sm text-gray-500">
            Assim que o estabelecimento marcar um pedido como pronto, ele aparecerá aqui automaticamente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pedidosProntos.map((pedido) => {
            const isSelected = selecionadosValidos.includes(pedido.id);
            const isDisabled = possuiViagemAtiva || (!isSelected && limiteAtingido);

            return (
              <label
                key={pedido.id}
                className={`block p-5 rounded-2xl border transition select-none ${
                  isSelected
                    ? "bg-orange-50 border-orange-500 shadow-md ring-2 ring-orange-500 cursor-pointer"
                    : isDisabled
                      ? "bg-gray-50 border-gray-200 opacity-55 cursor-not-allowed"
                      : "bg-white border-gray-200 hover:border-orange-300 shadow-sm cursor-pointer"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-orange-700 bg-orange-100 px-2.5 py-0.5 rounded-full">
                      {codigoPedidoCurto(pedido)}
                    </span>
                    <span className="ml-2 text-xs text-gray-400">
                      {quando(pedido.created_at)}
                    </span>
                  </div>

                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={isDisabled}
                    onChange={() => toggleSelecao(pedido.id)}
                    aria-label={`Selecionar pedido ${codigoPedidoCurto(pedido)} para viagem`}
                    className="w-5 h-5 accent-orange-600 rounded cursor-pointer disabled:cursor-not-allowed"
                  />
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2 text-gray-900">
                    <Icon name="pin" size={16} className="text-orange-600 shrink-0" />
                    <span className="text-lg font-extrabold leading-tight">
                      {pedido.bairro}
                    </span>
                  </div>

                  {pedido.estabelecimento_nome && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-500">
                      <Icon name="store" size={14} className="shrink-0" />
                      <span>{pedido.estabelecimento_nome}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-lg">
                      <Icon name="bag" size={13} />
                      {pedido.quantidade_itens}{" "}
                      {plural(pedido.quantidade_itens, "item", "itens")}
                    </span>

                    <span className="text-base font-black text-orange-600">
                      {brl(pedido.total)}
                    </span>
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
