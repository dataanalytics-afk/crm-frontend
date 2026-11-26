"use client";

import { useId, useMemo, useState } from "react";

/**
 * Small dependency-free line chart (one y-axis, 2px lines, recessive grid,
 * legend, crosshair + tooltip on hover/focus, keyboard stepping).
 * Colors are the validated categorical palette, assigned by a stable series
 * key — never by rank — so a series keeps its color between weeks.
 */

export const SERIES_COLORS = ["#f88828", "#2a78d6", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];

export type Series = { key: string; label: string; values: number[]; colorIndex: number };

const W = 720;
const H = 260;
const PAD = { top: 16, right: 16, bottom: 32, left: 48 };

function niceMax(v: number) {
  if (v <= 0) return 10;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

export default function LineChart({
  series,
  labels,
  unit,
  title,
}: {
  series: Series[];
  labels: string[];
  unit: string;
  title: string;
}) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);

  const max = useMemo(() => niceMax(Math.max(0, ...series.flatMap((s) => s.values))), [series]);
  const n = labels.length;
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * iw;
    setActive(Math.max(0, Math.min(n - 1, Math.round((px / iw) * (n - 1)))));
  }

  const tipLeft = active === null ? 0 : (x(active) / W) * 100;

  return (
    <figure className="m-0">
      <figcaption className="sr-only">{title}</figcaption>
      {/* legend: identity never by color alone */}
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Legend">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block h-0.5 w-4 rounded" style={{ background: SERIES_COLORS[s.colorIndex % 8] }} />
            {s.label}
          </li>
        ))}
      </ul>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full"
          role="img"
          aria-labelledby={`${id}-desc`}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
            if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
            if (e.key === "Escape") setActive(null);
          }}
          onBlur={() => setActive(null)}
        >
          <desc id={`${id}-desc`}>{`${title}. Use the left and right arrow keys to read each day.`}</desc>

          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--chart-text)">
                {Math.round(t)}
              </text>
            </g>
          ))}
          {labels.map((l, i) => (
            <text key={l + i} x={x(i)} y={H - 10} textAnchor="middle" fontSize={11} fill="var(--chart-text)">
              {l}
            </text>
          ))}

          {active !== null && (
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + ih} stroke="var(--chart-text)" strokeWidth={1} strokeDasharray="3 3" />
          )}

          {series.map((s) => (
            <g key={s.key}>
              <polyline
                points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
                fill="none"
                stroke={SERIES_COLORS[s.colorIndex % 8]}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {active !== null && (
                <circle
                  cx={x(active)}
                  cy={y(s.values[active] ?? 0)}
                  r={4.5}
                  fill={SERIES_COLORS[s.colorIndex % 8]}
                  stroke="var(--surface)"
                  strokeWidth={2}
                />
              )}
            </g>
          ))}

          {/* hit area larger than the marks */}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={iw}
            height={ih}
            fill="transparent"
            onPointerMove={onMove}
            onPointerLeave={() => setActive(null)}
          />
        </svg>

        {active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
            style={{
              left: `${tipLeft}%`,
              transform: tipLeft > 60 ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
            }}
          >
            <p className="mb-1 font-semibold text-slate-900">{labels[active]}</p>
            <ul className="space-y-0.5">
              {[...series]
                .sort((a, b) => (b.values[active] ?? 0) - (a.values[active] ?? 0))
                .map((s) => (
                  <li key={s.key} className="flex items-center justify-between gap-3 text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden className="inline-block h-2 w-2 rounded-full" style={{ background: SERIES_COLORS[s.colorIndex % 8] }} />
                      {s.label}
                    </span>
                    <span className="font-medium tabular-nums text-slate-900">
                      {(s.values[active] ?? 0).toLocaleString("en-IN")} {unit}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </div>
    </figure>
  );
}
