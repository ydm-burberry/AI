import type { Match, Team } from '../lib/types.ts';
import { fmtKst, isFinished, isLive, STATUS_KO } from '../lib/format.ts';

interface Props {
  matches: Match[];
  teamByCode: Map<string, Team>;
  /** 이 팀 관점에서 승/무/패 태그를 표시(선택). */
  perspectiveCode?: string;
  emptyText?: string;
}

function resultTag(m: Match, code: string): { label: string; cls: string } | null {
  if (!isFinished(m.status) || m.homeScore === null || m.awayScore === null) return null;
  const isHome = m.homeCode === code;
  const gf = isHome ? m.homeScore : m.awayScore;
  const ga = isHome ? m.awayScore : m.homeScore;
  if (gf > ga) return { label: '승', cls: 'bg-emerald-500/20 text-emerald-300' };
  if (gf < ga) return { label: '패', cls: 'bg-rose-500/20 text-rose-300' };
  return { label: '무', cls: 'bg-slate-500/20 text-slate-300' };
}

export default function FixtureList({
  matches,
  teamByCode,
  perspectiveCode,
  emptyText = '경기가 없습니다.',
}: Props) {
  if (matches.length === 0) {
    return <p className="text-sm text-slate-400 py-2">{emptyText}</p>;
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {matches.map((m) => {
        const home = teamByCode.get(m.homeCode);
        const away = teamByCode.get(m.awayCode);
        const finished = isFinished(m.status);
        const live = isLive(m.status);
        const tag = perspectiveCode ? resultTag(m, perspectiveCode) : null;
        return (
          <li
            key={m.id}
            className="flex items-center gap-2 rounded-lg bg-black/20 px-3 py-2 text-sm"
          >
            <span className="w-24 shrink-0 text-xs text-slate-400">
              {live ? (
                <span className="text-rose-400 font-semibold">● {STATUS_KO[m.status]}</span>
              ) : (
                fmtKst(m.utcDate)
              )}
            </span>
            <div className="flex flex-1 items-center justify-end gap-1.5 min-w-0">
              <span className="truncate text-right">{home?.nameKo ?? m.homeCode}</span>
              <span className="text-base">{home?.flag}</span>
            </div>
            <span className="shrink-0 px-2 font-bold tabular-nums">
              {finished || live
                ? `${m.homeScore ?? 0} : ${m.awayScore ?? 0}`
                : 'vs'}
            </span>
            <div className="flex flex-1 items-center gap-1.5 min-w-0">
              <span className="text-base">{away?.flag}</span>
              <span className="truncate">{away?.nameKo ?? m.awayCode}</span>
            </div>
            {tag && (
              <span className={`pill ${tag.cls} shrink-0`}>{tag.label}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
