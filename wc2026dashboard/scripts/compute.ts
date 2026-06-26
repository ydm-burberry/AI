/**
 * 정적 데이터(teams/groups/fixtures) + 결과 오버레이(public/data/results.json)를
 * 합쳐 순위·진출확률·경우의수를 계산하고 public/data/dashboard.json 으로 출력한다.
 *
 * 매일 14:00 KST GitHub Actions 에서: fetch-results → compute → build 순으로 실행.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type {
  ComputeMeta,
  Dashboard,
  Match,
  StandingRow,
  Team,
} from '../engine/types.ts';
import { GROUP_LETTERS } from '../engine/types.ts';
import { buildAllStandings, hasScore, rankThirdPlaces } from '../engine/standings.ts';
import { runMonteCarlo } from '../engine/montecarlo.ts';
import { buildScenarios } from '../engine/scenarios.ts';

const SIMULATIONS = Number(process.env.SIMULATIONS ?? 50000);
const root = process.cwd();

function loadJson<T>(rel: string): T {
  return JSON.parse(readFileSync(resolve(root, rel), 'utf8')) as T;
}

const { teams } = loadJson<{ teams: Team[] }>('data/teams.json');
const { groups } = loadJson<{ groups: Record<string, string[]> }>('data/groups.json');
const { matches: fixtures } = loadJson<{ matches: Match[] }>('data/fixtures.json');

// 결과 오버레이: { [matchId]: { homeScore, awayScore, status, utcDate? } }
type ResultOverlay = Record<
  string,
  { homeScore: number | null; awayScore: number | null; status?: Match['status']; utcDate?: string }
>;
let overlay: ResultOverlay = {};
const resultsPath = 'public/data/results.json';
if (existsSync(resolve(root, resultsPath))) {
  overlay = loadJson<ResultOverlay>(resultsPath);
}

const matches: Match[] = fixtures.map((f) => {
  const o = overlay[f.id];
  if (!o) return f;
  return {
    ...f,
    homeScore: o.homeScore ?? f.homeScore,
    awayScore: o.awayScore ?? f.awayScore,
    status: o.status ?? (o.homeScore !== null && o.homeScore !== undefined ? 'FINISHED' : f.status),
    utcDate: o.utcDate ?? f.utcDate,
  };
});

// ── 현재 순위표 ───────────────────────────────────────────
const standings = buildAllStandings(groups, matches);

// ── 현재 조 3위 교차 순위(상위 8 와일드카드) ───────────────
const currentThirds: StandingRow[] = GROUP_LETTERS.map((g) => standings[g][2]);
const { ordered: thirdPlace, qualified } = rankThirdPlaces(currentThirds);

// ── 몬테카를로 진출확률 ───────────────────────────────────
const probabilities = runMonteCarlo(teams, groups, matches, {
  simulations: SIMULATIONS,
  seed: 0x51ed,
});

// ── 경우의 수 시나리오 ────────────────────────────────────
const scenarios = buildScenarios({ teams, groups, matches, probabilities });

// ── 메타 ──────────────────────────────────────────────────
const now = new Date();
const playedCount = matches.filter(hasScore).length;
const meta: ComputeMeta = {
  updatedAtUtc: now.toISOString(),
  updatedAtKst: now.toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    dateStyle: 'medium',
    timeStyle: 'short',
  }),
  simulations: SIMULATIONS,
  dataSource: overlay && Object.keys(overlay).length > 0
    ? 'football-data.org + 내장 일정'
    : '내장 일정(스코어 미연동)',
  playedCount,
  totalCount: matches.length,
};

const dashboard: Dashboard = {
  meta,
  teams,
  groups,
  matches,
  standings,
  thirdPlace,
  thirdPlaceQualified: [...qualified],
  probabilities,
  scenarios,
};

const outDir = resolve(root, 'public/data');
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'dashboard.json'), JSON.stringify(dashboard) + '\n');
// 가벼운 메타 파일(빠른 갱신 확인용).
writeFileSync(resolve(outDir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n');

console.log(
  `compute 완료: ${playedCount}/${matches.length}경기 반영, ${SIMULATIONS} 시뮬레이션 → public/data/dashboard.json`,
);
