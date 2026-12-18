import type { PriceHistoryPoint } from "@/types/phone";
import { formatMoney } from "@/lib/currency";

type Props = {
  points: PriceHistoryPoint[];
};

export function PriceHistoryChart({ points }: Props) {
  if (!points.length) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        No historical price points recorded yet.
      </div>
    );
  }

  const values = points.map((p) => Number(p.price)).filter(Number.isFinite);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const width = 560;
  const height = 160;
  const padX = 16;
  const padY = 18;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((Number(p.price) - min) / range) * (height - padY * 2);
    return { x, y, point: p };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const latest = points[points.length - 1];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="font-semibold uppercase tracking-wide text-slate-700">
          Price History ({points.length} {points.length === 1 ? "point" : "points"})
        </span>
        <div className="flex items-center gap-4 tabular-nums">
          <span>Low: {formatMoney(min, latest.currency)}</span>
          <span>High: {formatMoney(max, latest.currency)}</span>
          <span className="font-semibold text-slate-900">
            Latest: {formatMoney(latest.price, latest.currency)}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-40 w-full overflow-visible"
        role="img"
        aria-label="Price history chart"
      >
        <polyline
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {coords.map((c, idx) => (
          <circle
            key={`${c.point.recorded_at}-${idx}`}
            cx={c.x}
            cy={c.y}
            r="3.5"
            fill="#1d4ed8"
          >
            <title>
              {new Date(c.point.recorded_at).toLocaleDateString()} —{" "}
              {formatMoney(c.point.price, c.point.currency)}
            </title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
