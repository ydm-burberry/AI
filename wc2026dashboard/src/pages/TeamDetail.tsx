import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDashboard, useIndices } from '../lib/data.tsx';
import { advanceColor, isFinished, pct, SCENARIO_STYLE } from '../lib/format.ts';
import StandingsTable from '../components/StandingsTable.tsx';
import FixtureList from '../components/FixtureList.tsx';
import ProbabilityBar from '../components/ProbabilityBar.tsx';
import ScenarioTable from '../components/ScenarioTable.tsx';

export default function TeamDetail() {
  const { code = '' } = useParams();
  const { data, loading, error } = useDashboard();
  const { teamByCode, probByCode, scenByCode } = useIndices(data);

  const teamMatches = useMemo(() => {
    if (!data) return [];
    return data.matches
      .filter((m) => m.homeCode === code || m.awayCode === code)
      .sort((a, b) => a.utcDate.localeCompare(b.utcDate));
  }, [data, code]);

  if (loading) return <p className="text-slate-400">데이터를 불러오는 중…</p>;
  if (error || !data)
    return <div className="card p-4 text-rose-300">데이터 로드 오류: {error}</div>;

  const team = teamByCode.get(code);
  if (!team)
    return (
      <div className="card p-4">
        <p>해당 국가를 찾을 수 없습니다: {code}</p>
        <Link to="/" className="text-emerald-400">← 대시보드로</Link>
      </div>
    );

  const prob = probByCode.get(code);
  const scen = scenByCode.get(code);
  const groupRows = data.standings[team.group] ?? [];
  const played = teamMatches.filter((m) => isFinished(m.status));
  const upcoming = teamMatches.filter((m) => !isFinished(m.status));
  const style = scen ? SCENARIO_STYLE[scen.status] : null;

  return (
    <div className="flex flex-col gap-5">
      <Link to="/" className="text-sm text-emerald-400 hover:text-emerald-300">
        ← 전체 대시보드
      </Link>

      {/* 헤더 */}
      <header className="card flex flex-wrap items-center gap-4 p-4">
        <span className="text-5xl leading-none">{team.flag}</span>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{team.nameKo}</h1>
          <p className="text-sm text-slate-400">
            {team.nameEn} · {team.group}조 · Pot {team.pot} · 전력 {team.rating}
            {team.host && ' · 개최국'}
          </p>
        </div>
        <div className="text-right">
          <div className={`text-3xl font-extrabold ${prob ? advanceColor(prob.advance) : ''}`}>
            {prob ? pct(prob.advance, 1) : '-'}
          </div>
          <div className="text-xs text-slate-400">32강 진출 확률</div>
          {style && (
            <span className={`pill mt-1 border ${style.cls}`}>{scen?.summaryKo}</span>
          )}
        </div>
      </header>

      {/* 진출 확률 */}
      <section className="card p-4">
        <h2 className="mb-3 text-lg font-bold">다음 라운드 진출 확률</h2>
        {prob ? (
          <div className="flex flex-col gap-2">
            <ProbabilityBar label="조 1위" value={prob.winGroup} color="bg-yellow-400" />
            <ProbabilityBar label="조 2위" value={prob.runnerUp} color="bg-emerald-400" />
            <ProbabilityBar label="3위 진출" value={prob.thirdAdvance} color="bg-sky-400" />
            <ProbabilityBar label="탈락" value={prob.eliminated} color="bg-rose-500" />
            <div className="mt-2 flex gap-4 text-sm text-slate-300">
              <span>기대 승점 <b className="text-slate-100">{prob.expectedPoints.toFixed(2)}</b></span>
              <span>기대 순위 <b className="text-slate-100">{prob.expectedRank.toFixed(2)}위</b></span>
              <span className="text-slate-500">({data.meta.simulations.toLocaleString()}회 시뮬레이션)</span>
            </div>
          </div>
        ) : (
          <p className="text-slate-400">확률 데이터가 없습니다.</p>
        )}
      </section>

      {/* 모든 경우의 수 */}
      <section className="card p-4">
        <h2 className="mb-2 text-lg font-bold">모든 경우의 수</h2>
        {scen ? (
          <>
            {scen.requiredConditionsKo.length > 0 && (
              <ul className="mb-3 flex flex-col gap-1 text-sm text-slate-200">
                {scen.requiredConditionsKo.map((c, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-emerald-400">•</span>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            )}
            <ScenarioTable combos={scen.combos} />
          </>
        ) : (
          <p className="text-slate-400">시나리오 데이터가 없습니다.</p>
        )}
      </section>

      {/* 지난 경기 / 예정 경기 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-2 text-lg font-bold">지난 경기</h2>
          <FixtureList
            matches={played}
            teamByCode={teamByCode}
            perspectiveCode={code}
            emptyText="아직 치른 경기가 없습니다."
          />
        </section>
        <section className="card p-4">
          <h2 className="mb-2 text-lg font-bold">예정된 경기</h2>
          <FixtureList
            matches={upcoming}
            teamByCode={teamByCode}
            emptyText="남은 조별리그 경기가 없습니다."
          />
        </section>
      </div>

      {/* 현재 조 순위 */}
      <section className="card p-4">
        <h2 className="mb-2 text-lg font-bold">{team.group}조 현재 순위</h2>
        <StandingsTable
          rows={groupRows}
          teamByCode={teamByCode}
          probByCode={probByCode}
          highlightCode={code}
        />
      </section>
    </div>
  );
}
