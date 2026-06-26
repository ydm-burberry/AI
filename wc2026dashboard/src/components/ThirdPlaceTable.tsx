import { Link } from 'react-router-dom';
import type { StandingRow, Team } from '../lib/types.ts';

interface Props {
  rows: StandingRow[];
  qualified: Set<string>;
  teamByCode: Map<string, Team>;
}

/** 12개 조 3위 교차 순위표. 상위 8팀이 와일드카드로 32강 진출. */
export default function ThirdPlaceTable({ rows, qualified, teamByCode }: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-slate-400">
            <th className="px-2 py-1.5 text-left font-medium">순위</th>
            <th className="px-2 py-1.5 text-left font-medium">국가</th>
            <th className="px-2 py-1.5 text-center font-medium">조</th>
            <th className="px-2 py-1.5 text-center font-medium">경기</th>
            <th className="px-2 py-1.5 text-center font-medium">득실</th>
            <th className="px-2 py-1.5 text-center font-semibold text-slate-300">승점</th>
            <th className="px-2 py-1.5 text-center font-medium">진출권</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const t = teamByCode.get(r.code);
            const isQ = qualified.has(r.code);
            return (
              <tr
                key={r.code}
                className={`border-t border-white/5 ${
                  isQ ? 'bg-emerald-500/10' : ''
                } ${i === 7 ? 'border-b-2 border-emerald-400/50' : ''}`}
              >
                <td className="px-2 py-1.5 text-slate-400">{i + 1}</td>
                <td className="px-2 py-1.5">
                  <Link
                    to={`/team/${r.code}`}
                    className="flex items-center gap-1.5 font-medium hover:text-emerald-300"
                  >
                    <span className="text-base">{t?.flag}</span>
                    {t?.nameKo ?? r.code}
                  </Link>
                </td>
                <td className="px-2 py-1.5 text-center text-slate-400">{r.group}</td>
                <td className="px-2 py-1.5 text-center text-slate-300">{r.played}</td>
                <td className="px-2 py-1.5 text-center text-slate-300">
                  {r.gd > 0 ? `+${r.gd}` : r.gd}
                </td>
                <td className="px-2 py-1.5 text-center font-bold">{r.points}</td>
                <td className="px-2 py-1.5 text-center">
                  {isQ ? (
                    <span className="pill bg-emerald-500/20 text-emerald-300">진출권</span>
                  ) : (
                    <span className="pill bg-slate-600/30 text-slate-400">탈락권</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">
        ※ 각 조 3위 12팀 중 <b className="text-emerald-400">상위 8팀</b>이 32강에 진출합니다
        (초록 경계선 위). 경기 미진행 시 현재 순위 기준.
      </p>
    </div>
  );
}
