"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { vincularEntregador } from "@/services/couriers";

interface PerfilEntregador {
  id: string;
  role: "entregador";
  establishment_id: string | null;
}

function isPerfilEntregador(
  value: unknown,
): value is Omit<PerfilEntregador, "id"> {
  if (typeof value !== "object" || value === null || !("role" in value)) {
    return false;
  }

  return (
    value.role === "entregador" &&
    "establishment_id" in value &&
    (typeof value.establishment_id === "string" ||
      value.establishment_id === null)
  );
}

function mensagemErro(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Não foi possível iniciar a viagem. Tente novamente.";
}

// Rota: /entregador/disponiveis — Lista pedidos prontos (mostra apenas bairro e valor) e permite selecionar até 3
export default function EntregadorDisponiveisPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [telefone, setTelefone] = useState("");
  const [codigoConexao, setCodigoConexao] = useState("");

  const {
    data: perfil,
    isLoading: carregandoPerfil,
    error: erroPerfil,
  } = useQuery({
    queryKey: ["perfil-entregador"],
    queryFn: async () => {
      const {
        data: { user },
        error: erroSessao,
      } = await supabase.auth.getUser();

      if (erroSessao) throw erroSessao;
      if (!user) throw new Error("Entre na sua conta de entregador.");

      const { data, error } = await supabase
        .from("profiles")
        .select("role, establishment_id")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      if (!isPerfilEntregador(data)) {
        throw new Error("Esta conta não está cadastrada como entregador.");
      }

      return { ...data, id: user.id };
    },
  });

  const vincularMutation = useMutation({
    mutationFn: () => vincularEntregador(telefone, codigoConexao),
    onSuccess: async () => {
      setTelefone("");
      setCodigoConexao("");
      await queryClient.invalidateQueries({ queryKey: ["perfil-entregador"] });
    },
  });

  // Busca pedidos com status 'pronto' que ainda não estão em viagem
  const { data: pedidosProntos = [], isLoading } = useQuery({
    queryKey: ["pedidos-prontos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("status", "pronto")
        .is("delivery_id", null);
      if (error) throw error;
      return data || [];
    },
    enabled: Boolean(perfil?.establishment_id),
    refetchInterval: 5000,
  });

  const {
    data: viagemAtivaId,
    isLoading: verificandoViagemAtiva,
    error: erroViagemAtiva,
  } = useQuery({
    queryKey: ["viagem-ativa-entregador", perfil?.id],
    queryFn: async () => {
      if (!perfil) throw new Error("Perfil do entregador não carregado.");

      const { data, error } = await supabase
        .from("deliveries")
        .select("id")
        .eq("entregador_id", perfil.id)
        .eq("status", "em_andamento")
        .order("iniciada_em", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data?.id ?? null;
    },
    enabled: Boolean(perfil?.id),
    refetchInterval: 5000,
  });

  // Alterna seleção de até 3 pedidos
  function toggleSelecao(id: string) {
    if (selecionados.includes(id)) {
      setSelecionados(selecionados.filter((item) => item !== id));
    } else {
      if (selecionados.length >= 3) {
        alert("Você pode selecionar no máximo 3 pedidos por viagem.");
        return;
      }
      setSelecionados([...selecionados, id]);
    }
  }

  // Inicia a viagem chamando a função RPC ou atualizando no banco
  const iniciarViagemMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("iniciar_viagem", {
        p_order_ids: selecionados,
      });

      if (error) throw error;
      if (typeof data !== "string") {
        throw new Error("Não foi possível iniciar a viagem.");
      }
      return data;
    },
    onSuccess: (entregaId) => {
      queryClient.invalidateQueries({ queryKey: ["pedidos-prontos"] });
      queryClient.invalidateQueries({ queryKey: ["viagem-ativa"] });
      router.push(`/entregador/viagem?id=${entregaId}`);
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["pedidos-prontos"] });
      queryClient.invalidateQueries({
        queryKey: ["viagem-ativa-entregador", perfil?.id],
      });
    },
  });

  if (carregandoPerfil) {
    return (
      <p className="py-8 text-center text-gray-500" role="status">
        Verificando seu vínculo com a empresa...
      </p>
    );
  }

  if (erroPerfil) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-gray-900">
          Não foi possível verificar seu cadastro
        </h1>
        <p className="mt-2 text-sm text-red-600" role="alert">
          {erroPerfil.message}
        </p>
      </div>
    );
  }

  if (!perfil?.establishment_id) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <span className="text-3xl" aria-hidden="true">🛵</span>
        <h1 className="mt-3 text-2xl font-black text-gray-900">
          Vincule sua conta à empresa
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Use o telefone informado pela empresa no seu pré-cadastro e o código
          de conexão fornecido por ela.
        </p>

        <form
          className="mt-6 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            vincularMutation.mutate();
          }}
        >
          <div>
            <label
              htmlFor="vinculo-telefone"
              className="mb-1 block text-sm font-semibold text-gray-800"
            >
              Telefone cadastrado pela empresa
            </label>
            <input
              id="vinculo-telefone"
              type="tel"
              autoComplete="tel"
              required
              value={telefone}
              onChange={(event) => setTelefone(event.target.value)}
              placeholder="(83) 90000-0000"
              className="w-full rounded-xl border border-gray-300 px-4 py-3"
            />
          </div>

          <div>
            <label
              htmlFor="vinculo-codigo"
              className="mb-1 block text-sm font-semibold text-gray-800"
            >
              Código de conexão da empresa
            </label>
            <input
              id="vinculo-codigo"
              type="text"
              autoComplete="off"
              required
              minLength={8}
              maxLength={8}
              value={codigoConexao}
              onChange={(event) =>
                setCodigoConexao(event.target.value.toUpperCase())
              }
              placeholder="AB12CD34"
              className="w-full rounded-xl border border-gray-300 px-4 py-3 uppercase tracking-widest"
            />
          </div>

          {vincularMutation.error ? (
            <p className="text-sm font-medium text-red-600" role="alert">
              {vincularMutation.error.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={
              vincularMutation.isPending ||
              telefone.replace(/\D/g, "").length < 10 ||
              codigoConexao.trim().length !== 8
            }
            className="w-full rounded-xl bg-orange-600 px-5 py-3 font-bold text-white transition hover:bg-orange-700 disabled:opacity-50"
          >
            {vincularMutation.isPending ? "Vinculando..." : "Vincular à empresa"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-gray-900">Pedidos Prontos</h1>
          <p className="text-sm text-gray-500">Selecione até 3 pedidos para iniciar sua rota</p>
        </div>

        {viagemAtivaId ? (
          <Link
            href={`/entregador/viagem?id=${viagemAtivaId}`}
            className="rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-orange-700"
          >
            Ver viagem em andamento
          </Link>
        ) : (
          <button
            onClick={() => iniciarViagemMutation.mutate()}
            disabled={
              selecionados.length === 0 ||
              iniciarViagemMutation.isPending ||
              verificandoViagemAtiva
            }
            className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold text-sm rounded-xl disabled:opacity-50 transition shadow"
          >
            {iniciarViagemMutation.isPending
              ? "Iniciando rota..."
              : verificandoViagemAtiva
                ? "Verificando viagem..."
                : `Iniciar Viagem (${selecionados.length}/3)`}
          </button>
        )}
      </div>

      {erroViagemAtiva ? (
        <p className="text-sm text-red-600" role="alert">
          Não foi possível consultar a viagem atual:{" "}
          {mensagemErro(erroViagemAtiva)}
        </p>
      ) : null}

      {viagemAtivaId ? (
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900">
          Você já tem uma viagem em andamento. Abra-a para ver os pedidos e
          concluir as entregas.
        </div>
      ) : null}

      {iniciarViagemMutation.isError ? (
        <p
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          Não foi possível iniciar a viagem:{" "}
          {mensagemErro(iniciarViagemMutation.error)}
        </p>
      ) : null}

      {viagemAtivaId ? null : isLoading ? (
        <p className="text-gray-500 py-8 text-center">Buscando pedidos disponíveis...</p>
      ) : pedidosProntos.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-gray-200 text-center">
          <p className="text-gray-500">Nenhum pedido pronto para entrega no momento.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {pedidosProntos.map((pedido: any) => {
            const isSelected = selecionados.includes(pedido.id);

            return (
              <div
                key={pedido.id}
                onClick={() => toggleSelecao(pedido.id)}
                className={`p-5 rounded-2xl border cursor-pointer transition ${
                  isSelected
                    ? "bg-orange-50 border-orange-500 shadow-md ring-2 ring-orange-500"
                    : "bg-white border-gray-200 hover:border-gray-300 shadow-sm"
                }`}
              >
                <div className="flex justify-between items-start">
                  <span className="text-xs font-bold text-gray-400">
                    #{pedido.id.slice(0, 6).toUpperCase()}
                  </span>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {}}
                    className="w-5 h-5 text-orange-600 rounded"
                  />
                </div>

                <div className="mt-3 space-y-1">
                  {/* Privacidade: mostra apenas bairro e valor */}
                  <div className="text-lg font-bold text-gray-900">Bairro: {pedido.bairro}</div>
                  <div className="text-xs text-gray-400">Endereço completo liberado ao sair</div>
                  <div className="text-sm font-extrabold text-orange-600 pt-2">
                    {(pedido.total / 100).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
