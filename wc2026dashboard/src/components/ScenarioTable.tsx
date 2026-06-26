import type { ScenarioCombo } from '../lib/types.ts';

interface Props {
  combos: ScenarioCombo[];
}

const RESULT_CHIP: Record<'W' | 'D' | 'L', { t: string; cls: string }> = {
  W: { t: '승', cls: 'bg-emerald-500/25 text-emerald-200' },
  D: { t: '무', cls: 'bg-slate-500/25 text-slate-200' },
  L: { t: '패', cls: 'bg-rose-500/25 text-rose-200' },
};

function verdict(c: ScenarioCombo): { label: string; cls: string } {
  if (c.top2Guaranteed) return { label: '직행 확정', cls: 'bg-emerald-500/20 text-emerald-300' };
  if (c.top2Possible) return { label: '직행 가능', cls: 'bg-lime-500/20 text-lime-300' };
  if (c.rankBest === 3) return { label: '3위(와일드카드)', cls: 'bg-amber-500/20 text-amber-300' };
  return { label: '탈락권', cls: 'bg-rose-500/20 text-rose-300' };
}

function rankRange(c: ScenarioCombo): string {
  return c.rankBest === c.rankWorst ? `${c.rankBest}위` : `${c.rankBest}~${c.rankWorst}위`;
}

export default function ScenarioTable({ combos }: Props) {
  if (combos.length === 0) {
    return <p className="text-sm text-slate-400">남은 경기가 없습니다.</p>;
  }
  // 자기 잔여경기 id 순서(첫 조합 기준).
  const matchIds = Object.keys(combos[0].outcomes);

  if (matchIds.length === 0) {
    const v = verdict(combos[0]);
    return (
      <div className="text-sm text-slate-300">
        남은 자기 경기 없음 · 최종 순위{' '}
        <span className="font-semibold">{rankRange(combos[0])}</span>{' '}
        <span className={`pill ${v.cls}`}>{v.label}</span>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-slate-400">
            {matchIds.map((id) => (
              <th key={id} className="px-2 py-1.5 text-left font-medium">
                {combos[0].labels[id]}
              </th>
            ))}
            <th className="px-2 py-1.5 text-center font-medium">조 순위</th>
            <th className="px-2 py-1.5 text-center font-medium">진출 판정</th>
          </tr>
        </thead>
        <tbody>
          {combos.map((c, i) => {
            const v = verdict(c);
            return (
              <tr key={i} className="border-t border-white/5 hover:bg-white/5">
                {matchIds.map((id) => {
                  const chip = RESULT_CHIP[c.outcomes[id]];
                  return (
                    <td key={id} className="px-2 py-1.5">
                      <span className={`pill ${chip.cls}`}>{chip.t}</span>
                    </td>
                  );
                })}
                <td className="px-2 py-1.5 text-center text-slate-300 tabular-nums">
                  {rankRange(c)}
                </td>
                <td className="px-2 py-1.5 text-center">
                  <span className={`pill ${v.cls}`}>{v.label}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
