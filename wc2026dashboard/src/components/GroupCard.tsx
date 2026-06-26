import { Link } from 'react-router-dom';
import type { Match, StandingRow, Team, TeamProbability } from '../lib/types.ts';
import StandingsTable from './StandingsTable.tsx';
import { fmtKst, isFinished } from '../lib/format.ts';

interface Props {
  group: string;
  rows: StandingRow[];
  matches: Match[];
  teamByCode: Map<string, Team>;
  probByCode: Map<string, TeamProbability>;
}

export default function GroupCard({
  group,
  rows,
  matches,
  teamByCode,
  probByCode,
}: Props) {
  const next = matches
    .filter((m) => !isFinished(m.status))
    .sort((a, b) => a.utcDate.localeCompare(b.utcDate))[0];

  return (
    <section className="card p-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/20 text-emerald-300">
            {group}
          </span>
          <span className="text-slate-300 text-sm font-medium">조</span>
        </h2>
      </div>
      <StandingsTable
        rows={rows}
        teamByCode={teamByCode}
        probByCode={probByCode}
      />
      {next && (
        <p className="mt-2 truncate text-xs text-slate-400">
          다음 경기 · {fmtKst(next.utcDate)} ·{' '}
          {teamByCode.get(next.homeCode)?.nameKo} vs{' '}
          {teamByCode.get(next.awayCode)?.nameKo}
        </p>
      )}
      <Link
        to={`/team/${rows[0]?.code ?? ''}`}
        className="mt-1 inline-block text-xs text-emerald-400 hover:text-emerald-300"
      >
        팀별 상세 보기 →
      </Link>
    </section>
  );
}
