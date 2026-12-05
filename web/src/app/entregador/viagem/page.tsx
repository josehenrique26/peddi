"use client";

import Link from "next/link";
import { useState } from "react";
import { BadgeStatus } from "@/components/BadgeStatus";
import { Icon } from "@/components/Icon";
import { ModalCodigo } from "@/components/ModalCodigo";
import { ModalFalhaEntrega } from "@/components/ModalFalhaEntrega";
import { useToast } from "@/components/ToastProvider";
import {
  useConfirmarEntrega,
  useRegistrarFalhaEntrega,
  useViagemAtiva,
} from "@/hooks/useEntregador";
import {
  apenasDigitos,
  brl,
  codigoPedidoCurto,
  formatarTelefone,
  hora,
  plural,
} from "@/lib/format";
import {
  LIMITE_TENTATIVAS_CODIGO,
  paradaEstaFinalizada,
  type ParadaViagem,
  type ResultadoConfirmarEntrega,
  urlGoogleMaps,
  urlWaze,
} from "@/services/entregas";

const ROTULO_PAGAMENTO: Record<string, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  cartao: "Cartão na entrega",
};

// RF-ENT-12 (#211) & RF-ENT-13 (#212): Painel da viagem ativa, dados completos de rota, código e falha via RPC
export default function EntregadorViagemPage() {
  const { avisar } = useToast();
  const { data: viagem, isLoading, isError, error, refetch } = useViagemAtiva();
  const confirmarMutation = useConfirmarEntrega();
  const falhaMutation = useRegistrarFalhaEntrega();

  const [paradaParaCodigo, setParadaParaCodigo] = useState<ParadaViagem | null>(null);
  const [paradaParaFalha, setParadaParaFalha] = useState<ParadaViagem | null>(null);

  const paradas = viagem?.paradas ?? [];
  const totalParadas = paradas.length;
  const concluidas = paradas.filter((p) => paradaEstaFinalizada(p.status)).length;
  const restantes = totalParadas - concluidas;
  const progressoPct = totalParadas > 0 ? Math.round((concluidas / totalParadas) * 100) : 0;

  async function handleConfirmarCodigo(
    codigoDigitado: string
  ): Promise<ResultadoConfirmarEntrega> {
    if (!paradaParaCodigo) {
      return { ok: false, erro: "Nenhuma parada selecionada." };
    }

    const resultado = await confirmarMutation.mutateAsync({
      orderId: paradaParaCodigo.id,
      codigo: codigoDigitado,
    });

    if (resultado.ok) {
      const eraUltima = restantes <= 1;
      avisar(
        eraUltima
          ? "Entrega confirmada! Viagem finalizada com sucesso."
          : `Entrega do pedido ${codigoPedidoCurto(paradaParaCodigo)} confirmada!`,
        "ok"
      );
    } else if (resultado.bloqueado) {
      avisar(
        "Limite de 3 tentativas atingido. Pedido bloqueado — registre a falha na entrega.",
        "err"
      );
    }

    return resultado;
  }

  async function handleRegistrarFalha(motivo: string) {
    if (!paradaParaFalha) return;

    await falhaMutation.mutateAsync({
      orderId: paradaParaFalha.id,
      motivo,
    });

    const eraUltima = restantes <= 1;
    avisar(
      eraUltima
        ? "Falha registrada e viagem encerrada. Você já pode iniciar uma nova viagem."
        : `Falha registrada no pedido ${codigoPedidoCurto(paradaParaFalha)}.`,
      "info"
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
            Viagem em Andamento
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Endereços completos e contatos liberados. Confirme cada parada com o código de 4 dígitos.
          </p>
        </div>

        {viagem && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-100 text-orange-800 text-xs font-extrabold self-start sm:self-auto">
            <Icon name="clock" size={14} />
            Iniciada às {hora(viagem.iniciada_em)}
          </span>
        )}
      </div>

      {/* Estados de carregamento / erro / sem viagem */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white p-6 rounded-2xl border border-gray-200 animate-pulse space-y-3"
            >
              <div className="h-4 w-32 bg-gray-200 rounded" />
              <div className="h-6 w-48 bg-gray-200 rounded" />
              <div className="h-16 w-full bg-gray-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-bold text-red-700">
            {error instanceof Error ? error.message : "Erro ao carregar viagem ativa."}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-4 py-2 bg-red-600 text-white font-bold text-sm rounded-xl hover:bg-red-700 transition"
          >
            Tentar novamente
          </button>
        </div>
      ) : !viagem || paradas.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-gray-200 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-full bg-green-100 text-green-600 flex items-center justify-center">
            <Icon name="checkc" size={28} />
          </div>
          <div>
            <h2 className="text-xl font-black text-gray-900">
              Nenhuma viagem ativa no momento
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Todas as paradas foram concluídas ou você ainda não iniciou uma rota.
            </p>
          </div>
          <Link
            href="/entregador/disponiveis"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm rounded-xl transition shadow"
          >
            <Icon name="inbox" size={16} />
            <span>Ver pedidos prontos</span>
          </Link>
        </div>
      ) : (
        <>
          {/* Indicador de progresso (RF-ENT-12) */}
          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icon name="route" size={18} className="text-orange-600" />
                <span className="text-sm font-extrabold text-gray-900">
                  {concluidas} de {totalParadas}{" "}
                  {plural(totalParadas, "concluída", "concluídas")}
                </span>
              </div>
              <span className="text-xs font-bold text-gray-500">
                {restantes > 0
                  ? `${restantes} ${plural(restantes, "parada restante", "paradas restantes")}`
                  : "Todas as paradas encerradas"}
              </span>
            </div>

            <div
              className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={progressoPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-green-600 rounded-full transition-all duration-300"
                style={{ width: `${progressoPct}%` }}
              />
            </div>

            <p className="text-xs text-gray-500">
              Novas viagens ficam bloqueadas até que todas as paradas desta rota sejam entregues ou
              encerradas.
            </p>
          </div>

          {/* Lista de paradas da viagem */}
          <div className="space-y-4">
            {paradas.map((parada, index) => {
              const finalizada = paradaEstaFinalizada(parada.status);
              const bloqueada =
                parada.status === "bloqueado" ||
                parada.tentativas >= LIMITE_TENTATIVAS_CODIGO;
              const telLimpo = apenasDigitos(parada.telefone);
              const pagamento =
                ROTULO_PAGAMENTO[parada.forma_pagamento] || parada.forma_pagamento;

              return (
                <article
                  key={parada.id}
                  className={`bg-white p-5 rounded-2xl border shadow-sm space-y-4 transition ${
                    bloqueada
                      ? "border-red-300 ring-1 ring-red-200"
                      : finalizada
                        ? "border-gray-200 opacity-75"
                        : "border-gray-200"
                  }`}
                >
                  {/* Cabeçalho da parada */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-orange-600 uppercase">
                          Parada #{index + 1}
                        </span>
                        <span className="text-xs font-bold text-gray-400">
                          {codigoPedidoCurto(parada)}
                        </span>
                      </div>
                      <h2 className="font-black text-gray-900 text-lg mt-0.5">
                        {parada.nome_cliente}
                      </h2>
                      <p className="text-xs text-gray-500">
                        Tel: {parada.telefone ? formatarTelefone(parada.telefone) : "Não informado"}
                      </p>
                    </div>

                    <BadgeStatus status={parada.status} />
                  </div>

                  {/* Endereço completo liberado na rota */}
                  <div className="p-3.5 bg-gray-50 rounded-xl text-sm text-gray-800 space-y-1 border border-gray-100">
                    <div className="flex items-start gap-2">
                      <Icon name="pin" size={16} className="text-orange-600 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="font-bold text-gray-900">
                          {parada.endereco}
                          {parada.complemento ? ` — ${parada.complemento}` : ""}
                        </p>
                        <p className="text-xs text-gray-600">
                          Bairro: <strong>{parada.bairro}</strong>
                          {parada.cidade ? ` · ${parada.cidade}` : ""}
                          {parada.cep ? ` · CEP ${parada.cep}` : ""}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Resumo dos itens e pagamento */}
                  <div className="text-xs text-gray-600 space-y-1.5">
                    {parada.itens.length > 0 && (
                      <ul className="space-y-1">
                        {parada.itens.map((item) => (
                          <li key={item.id} className="flex items-baseline gap-1.5">
                            <span className="font-bold text-gray-900">
                              {item.quantidade}x
                            </span>
                            <span>{item.nome_produto}</span>
                            {item.observacao && (
                              <span className="text-gray-400 italic">
                                ({item.observacao})
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                      <span className="text-gray-500">
                        Pagamento: <strong className="text-gray-700">{pagamento}</strong>
                      </span>
                      <span className="text-sm font-black text-orange-600">
                        {brl(parada.total)}
                      </span>
                    </div>
                  </div>

                  {/* Aviso de bloqueio por tentativas (RF-ENT-13) */}
                  {bloqueada && !finalizada && (
                    <div
                      role="alert"
                      className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start gap-2.5"
                    >
                      <Icon name="ban" size={16} className="text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          Código bloqueado após {LIMITE_TENTATIVAS_CODIGO} tentativas incorretas
                        </p>
                        <p className="mt-0.5">
                          Não é possível inserir novos códigos para esta parada. Entre em contato
                          com o cliente ou registre a falha na entrega para concluir sua rota.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Motivo salvo caso a parada tenha sido marcada como não concluída */}
                  {parada.status === "nao_concluido" && parada.motivo_falha && (
                    <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700">
                      <strong>Motivo registrado:</strong> {parada.motivo_falha}
                    </div>
                  )}

                  {/* Atalhos de GPS e telefone (sempre úteis enquanto não finalizada) */}
                  {!finalizada && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <a
                        href={urlGoogleMaps(parada)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 border border-gray-300 text-gray-700 font-bold text-xs rounded-xl hover:bg-gray-50 transition"
                      >
                        <Icon name="pin" size={14} />
                        <span>Google Maps</span>
                      </a>

                      <a
                        href={urlWaze(parada)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 border border-gray-300 text-gray-700 font-bold text-xs rounded-xl hover:bg-gray-50 transition"
                      >
                        <Icon name="route" size={14} />
                        <span>Waze</span>
                      </a>

                      {telLimpo ? (
                        <a
                          href={`tel:${telLimpo}`}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 border border-gray-300 text-gray-700 font-bold text-xs rounded-xl hover:bg-gray-50 transition"
                        >
                          <Icon name="phone" size={14} />
                          <span>Ligar para cliente</span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center justify-center gap-1.5 py-2 px-3 border border-gray-200 text-gray-400 font-semibold text-xs rounded-xl">
                          <Icon name="phone" size={14} />
                          <span>Sem telefone</span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Ações de conclusão / falha */}
                  {!finalizada && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      {!bloqueada && (
                        <button
                          type="button"
                          onClick={() => setParadaParaCodigo(parada)}
                          className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-green-600 hover:bg-green-700 text-white font-bold text-sm rounded-xl transition shadow"
                        >
                          <Icon name="key" size={16} />
                          <span>
                            Confirmar Entrega
                            {parada.tentativas > 0
                              ? ` (${parada.tentativas}/${LIMITE_TENTATIVAS_CODIGO})`
                              : ""}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setParadaParaFalha(parada)}
                        className={`inline-flex items-center justify-center gap-2 py-2.5 px-4 font-bold text-sm rounded-xl transition ${
                          bloqueada
                            ? "flex-1 bg-red-600 hover:bg-red-700 text-white shadow"
                            : "border border-red-300 text-red-700 hover:bg-red-50"
                        }`}
                      >
                        <Icon name="alert" size={16} />
                        <span>Registrar Falha</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Modal de validação do código de 4 dígitos (RF-ENT-13) */}
      <ModalCodigo
        pedidoId={paradaParaCodigo?.id ?? ""}
        codigoPedido={paradaParaCodigo ? codigoPedidoCurto(paradaParaCodigo) : undefined}
        nomeCliente={paradaParaCodigo?.nome_cliente}
        tentativasAtuais={paradaParaCodigo?.tentativas ?? 0}
        isOpen={Boolean(paradaParaCodigo)}
        onClose={() => setParadaParaCodigo(null)}
        onConfirmar={handleConfirmarCodigo}
        onAbrirFalha={() => {
          if (paradaParaCodigo) {
            setParadaParaFalha(paradaParaCodigo);
          }
        }}
      />

      {/* Modal de registro de falha na entrega (RF-ENT-13) */}
      <ModalFalhaEntrega
        pedidoId={paradaParaFalha?.id ?? ""}
        codigoPedido={paradaParaFalha ? codigoPedidoCurto(paradaParaFalha) : undefined}
        nomeCliente={paradaParaFalha?.nome_cliente}
        isOpen={Boolean(paradaParaFalha)}
        onClose={() => setParadaParaFalha(null)}
        onConfirmarFalha={handleRegistrarFalha}
      />
    </div>
  );
}
