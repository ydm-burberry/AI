import { pct } from '../lib/format.ts';

interface Props {
  label: string;
  value: number; // 0~1
  color: string; // tailwind bg-*
}

/** 가로 막대형 확률 게이지. */
export default function ProbabilityBar({ label, value, color }: Props) {
  const w = Math.max(0, Math.min(100, value * 100));
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 shrink-0 text-xs text-slate-300">{label}</span>
      <div className="relative h-4 flex-1 overflow-hidden rounded-full bg-black/30">
        <div
          className={`absolute inset-y-0 left-0 ${color} transition-all`}
          style={{ width: `${w}%` }}
        />
      </div>
      <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums">
        {pct(value, 1)}
      </span>
    </div>
  );
}
