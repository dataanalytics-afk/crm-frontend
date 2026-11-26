/**
 * Horizontal bar list: one series, so no legend — the card title names it.
 * Bars use a single blue (magnitude), value labels in text ink, 2px gaps.
 */
export default function BarList({
  items,
  format,
  limit = 10,
}: {
  items: { label: string; value: number }[];
  format: (n: number) => string;
  limit?: number;
}) {
  const shown = items.slice(0, limit);
  const max = Math.max(1, ...shown.map((i) => i.value));
  if (!shown.length) return <p className="text-sm text-slate-500">No data.</p>;
  return (
    <ul className="space-y-2">
      {shown.map((i) => (
        <li key={i.label} className="grid grid-cols-[minmax(6rem,10rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-slate-700" title={i.label}>
            {i.label}
          </span>
          <span className="h-3 overflow-hidden rounded-r bg-slate-100" aria-hidden>
            <span className="block h-full rounded-r bg-[var(--brand)]" style={{ width: `${(Math.max(0, i.value) / max) * 100}%` }} />
          </span>
          <span className="tabular-nums font-medium text-slate-900">{format(i.value)}</span>
        </li>
      ))}
      {items.length > limit && <li className="text-xs text-slate-500">+ {items.length - limit} more</li>}
    </ul>
  );
}
