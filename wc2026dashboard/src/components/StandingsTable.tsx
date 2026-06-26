import { Link } from 'react-router-dom';
import type { StandingRow, Team, TeamProbability } from '../lib/types.ts';
import { advanceColor, pct } from '../lib/format.ts';

interface Props {
  rows: StandingRow[];
  teamByCode: Map<string, Team>;
  probByCode: Map<string, TeamProbability>;
  highlightCode?: string;
  /** 진출 확률 열 표시 여부. */
  showProb?: boolean;
}

/** 순위에 따른 배경(1·2위 직행권 = 초록, 3위 = 황색). */
function rankCls(rank: number): string {
  if (rank <= 2) return 'border-l-2 border-emerald-400';
  if (rank === 3) return 'border-l-2 border-amber-400';
  return 'border-l-2 border-transparent';
}

export default function StandingsTable({
  rows,
  teamByCode,
  probByCode,
  highlightCode,
  showProb = true,
}: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-slate-400 text-xs">
            <th className="px-1 py-1 text-left font-medium">#</th>
            <th className="px-1 py-1 text-left font-medium">국가</th>
            <th className="px-1 py-1 text-center font-medium" title="경기">경</th>
            <th className="px-1 py-1 text-center font-medium" title="승">승</th>
            <th className="px-1 py-1 text-center font-medium" title="무">무</th>
            <th className="px-1 py-1 text-center font-medium" title="패">패</th>
            <th className="px-1 py-1 text-center font-medium" title="득실차">득실</th>
            <th className="px-1 py-1 text-center font-semibold text-slate-300">점</th>
            {showProb && (
              <th className="px-1 py-1 text-right font-medium">진출%</th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const t = teamByCode.get(r.code);
            const prob = probByCode.get(r.code);
            const isHi = r.code === highlightCode;
            return (
              <tr
                key={r.code}
                className={`${rankCls(r.rank)} ${
                  isHi ? 'bg-white/10' : 'hover:bg-white/5'
                } transition-colors`}
              >
                <td className="px-1 py-1.5 text-slate-400">{r.rank}</td>
                <td className="px-1 py-1.5">
                  <Link
                    to={`/team/${r.code}`}
                    className="flex items-center gap-1.5 font-medium hover:text-emerald-300"
                  >
                    <span className="text-base leading-none">{t?.flag}</span>
                    <span className="truncate">{t?.nameKo ?? r.code}</span>
                  </Link>
                </td>
                <td className="px-1 py-1.5 text-center text-slate-300">{r.played}</td>
                <td className="px-1 py-1.5 text-center text-slate-300">{r.won}</td>
                <td className="px-1 py-1.5 text-center text-slate-300">{r.drawn}</td>
                <td className="px-1 py-1.5 text-center text-slate-300">{r.lost}</td>
                <td className="px-1 py-1.5 text-center text-slate-300">
                  {r.gd > 0 ? `+${r.gd}` : r.gd}
                </td>
                <td className="px-1 py-1.5 text-center font-bold">{r.points}</td>
                {showProb && (
                  <td
                    className={`px-1 py-1.5 text-right font-semibold ${
                      prob ? advanceColor(prob.advance) : 'text-slate-500'
                    }`}
                  >
                    {prob ? pct(prob.advance, 0) : '-'}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
