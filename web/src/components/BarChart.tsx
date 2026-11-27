"use client";

import { useEffect, useRef, useState } from "react";
import type { BaldeGrafico } from "@/lib/reports";

const ALTURA = 240;
const M = { topo: 20, direita: 4, baixo: 26, esquerda: 30 };
const LARGURA_MAX_BARRA = 24;
const FOLGA = 2;
const RAIO = 4;

function escalaY(maximo: number) {
  const teto = Math.max(4, Math.ceil(maximo / 4) * 4);
  return { teto, marcas: [0, teto / 2, teto] };
}

function caminhoBarra(x: number, y: number, w: number, alt: number) {
  const r = Math.min(RAIO, w / 2, alt);
  return `M${x},${y + alt}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + alt}Z`;
}

interface BarChartProps {
  baldes: BaldeGrafico[];
  descricao?: string;
}

// Componente React equivalente a vanilla/src/components/bar-chart.js
export function BarChart({
  baldes,
  descricao = "Gráfico de colunas com a quantidade de pedidos por intervalo.",
}: BarChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [largura, setLargura] = useState(680);
  const [tip, setTip] = useState<{ balde: BaldeGrafico; x: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const atualizarLargura = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 0) setLargura(w);
    };

    atualizarLargura();
    const ro = new ResizeObserver(atualizarLargura);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!baldes.length) return null;

  const util = Math.max(100, largura - M.esquerda - M.direita);
  const altUtil = ALTURA - M.topo - M.baixo;
  const maximo = Math.max(...baldes.map((b) => b.pedidos), 0);
  const { teto, marcas } = escalaY(maximo);
  const slot = util / baldes.length;
  const larguraBarra = Math.max(4, Math.min(LARGURA_MAX_BARRA, slot - FOLGA));
  const yDe = (v: number) => M.topo + altUtil - (v / teto) * altUtil;
  const indicePico = maximo > 0 ? baldes.findIndex((b) => b.pedidos === maximo) : -1;

  return (
    <div className="chart" ref={containerRef}>
      <div className="chart-area">
        <svg
          className="chart-svg"
          width={largura}
          height={ALTURA}
          viewBox={`0 0 ${largura} ${ALTURA}`}
          role="img"
          aria-label={descricao}
        >
          {marcas.map((v) => (
            <g key={v}>
              <line
                x1={M.esquerda}
                x2={largura - M.direita}
                y1={yDe(v)}
                y2={yDe(v)}
                className={v === 0 ? "chart-base" : "chart-grid"}
              />
              <text
                x={M.esquerda - 6}
                y={yDe(v) + 4}
                textAnchor="end"
                className="chart-ax"
              >
                {v}
              </text>
            </g>
          ))}

          {baldes.map((b, i) => {
            const cx = M.esquerda + slot * i + slot / 2;
            const alt = (b.pedidos / teto) * altUtil;
            return (
              <g key={`${b.inicio}-${i}`}>
                {alt > 0 ? (
                  <path
                    d={caminhoBarra(
                      cx - larguraBarra / 2,
                      M.topo + altUtil - alt,
                      larguraBarra,
                      alt
                    )}
                    className="chart-bar"
                  />
                ) : null}

                {b.rotulo ? (
                  <text
                    x={cx}
                    y={ALTURA - 8}
                    textAnchor="middle"
                    className="chart-ax"
                  >
                    {b.rotulo}
                  </text>
                ) : null}

                {i === indicePico ? (
                  <text
                    x={cx}
                    y={M.topo + altUtil - alt - 6}
                    textAnchor="middle"
                    className="chart-peak"
                  >
                    {b.pedidos}
                  </text>
                ) : null}

                <rect
                  x={cx - slot / 2}
                  y={M.topo}
                  width={slot}
                  height={altUtil + M.baixo}
                  className="chart-hit"
                  onPointerEnter={() => setTip({ balde: b, x: cx })}
                  onPointerMove={() => setTip({ balde: b, x: cx })}
                  onPointerLeave={() => setTip(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {tip ? (
        <div
          className="chart-tip"
          role="status"
          style={{
            left: `${Math.min(Math.max(tip.x - 65, 0), Math.max(0, largura - 140))}px`,
          }}
        >
          <strong>{tip.balde.titulo}</strong>
          <span>
            {tip.balde.futuro
              ? "Ainda não chegou"
              : `${tip.balde.pedidos} ${tip.balde.pedidos === 1 ? "pedido" : "pedidos"}`}
          </span>
        </div>
      ) : null}
    </div>
  );
}
