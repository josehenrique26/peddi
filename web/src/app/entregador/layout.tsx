"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { useViagemAtiva } from "@/hooks/useEntregador";
import { paradaEstaFinalizada } from "@/services/entregas";

export default function EntregadorLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: viagemAtiva } = useViagemAtiva();

  const pendentes = viagemAtiva
    ? viagemAtiva.paradas.filter((p) => !paradaEstaFinalizada(p.status)).length
    : 0;

  const isDisponiveis = pathname.startsWith("/entregador/disponiveis");
  const isViagem = pathname.startsWith("/entregador/viagem");

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
            <Icon name="bike" size={22} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-orange-600">
              Painel do Entregador
            </p>
            <p className="text-sm text-gray-500">
              Retire até 3 pedidos por viagem e confirme com o código do cliente
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-2" aria-label="Navegação do entregador">
          <Link
            href="/entregador/disponiveis"
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
              isDisponiveis
                ? "bg-orange-600 text-white shadow-sm"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            <Icon name="inbox" size={16} />
            <span>Disponíveis</span>
          </Link>

          <Link
            href="/entregador/viagem"
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
              isViagem
                ? "bg-orange-600 text-white shadow-sm"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            <Icon name="route" size={16} />
            <span>Viagem Atual</span>
            {viagemAtiva && pendentes > 0 && (
              <span
                className={`px-2 py-0.5 text-xs rounded-full font-extrabold ${
                  isViagem ? "bg-white text-orange-600" : "bg-orange-600 text-white"
                }`}
              >
                {pendentes}
              </span>
            )}
          </Link>
        </nav>
      </div>

      {children}
    </div>
  );
}
