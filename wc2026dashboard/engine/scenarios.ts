import type {
  GroupLetter,
  Match,
  ScenarioCombo,
  Team,
  TeamProbability,
  TeamScenario,
} from './types.ts';
import { hasScore } from './standings.ts';

/** 진출 가능성이 사실상 0/1로 간주되는 임계값(MC 표본오차 흡수). */
const EPS = 0.0008;

type Outcome = 'H' | 'D' | 'A';
const OUTCOMES: Outcome[] = ['H', 'D', 'A'];

/** 경기 결과(H/D/A) → [홈 승점, 원정 승점]. */
function pointsForOutcome(o: Outcome): [number, number] {
  if (o === 'H') return [3, 0];
  if (o === 'A') return [0, 3];
  return [1, 1];
}

function cartesian<T>(dims: T[][]): T[][] {
  return dims.reduce<T[][]>(
    (acc, dim) => acc.flatMap((prefix) => dim.map((d) => [...prefix, d])),
    [[]],
  );
}

/** 경기 방향(H/D/A)을 팀 관점(W/D/L)으로 변환. */
function outcomeToTeamResult(isHome: boolean, o: Outcome): 'W' | 'D' | 'L' {
  if (o === 'D') return 'D';
  const homeWon = o === 'H';
  return homeWon === isHome ? 'W' : 'L';
}

export interface ScenarioInput {
  teams: Team[];
  groups: Record<string, string[]>;
  matches: Match[];
  /** 몬테카를로 확률(와일드카드/탈락 판정 보조). */
  probabilities: TeamProbability[];
}

/**
 * 각 팀의 잔여경기 경우의 수를 전수계산해 진출 시나리오를 만든다.
 * - 1·2위 직행은 **승점 기준으로 엄밀히** 판정한다. FIFA 순위 규정은
 *   승점 → 득실차 → 다득점 → 승자승 순이므로, 같은 승점으로 끝나는 팀들은
 *   득실차 결과에 따라 갈린다(미정). 따라서 best=동률 모두 이김, worst=동률
 *   모두 짐 으로 잡아 "득실 무관 직행 확정(worst≤2)"과 "득실 따라 가능(best≤2)"을 구분.
 * - 3위 와일드카드는 본질적으로 타 조 의존 → 몬테카를로 확률로 보완.
 */
export function buildScenarios(input: ScenarioInput): TeamScenario[] {
  const { teams, groups, matches, probabilities } = input;
  const teamMap = new Map(teams.map((t) => [t.code, t]));
  const probMap = new Map(probabilities.map((p) => [p.code, p]));
  const labelFor = (code: string) => {
    const t = teamMap.get(code);
    return t ? `${t.flag} ${t.nameKo}` : code;
  };

  return teams.map((team) =>
    buildOne(team, groups[team.group], matches, probMap, labelFor),
  );
}

function buildOne(
  team: Team,
  codes: string[],
  allMatches: Match[],
  probMap: Map<string, TeamProbability>,
  labelFor: (code: string) => string,
): TeamScenario {
  const group = team.group as GroupLetter;
  const groupMatches = allMatches.filter((m) => m.group === group);
  const played = groupMatches.filter(hasScore);
  const remaining = groupMatches
    .filter((m) => !hasScore(m))
    .sort((a, b) => a.matchday - b.matchday);

  const own = remaining.filter(
    (m) => m.homeCode === team.code || m.awayCode === team.code,
  );
  const others = remaining.filter(
    (m) => m.homeCode !== team.code && m.awayCode !== team.code,
  );

  const otherCombos = cartesian(others.map(() => OUTCOMES));
  const ownDims = own.map(() => OUTCOMES);
  const ownCombos = own.length ? cartesian(ownDims) : [[]];

  const prob = probMap.get(team.code);
  const mcAdvance = prob ? prob.advance : 0;

  // 확정(played) 경기로부터 팀별 기본 승점.
  const basePoints = new Map<string, number>(codes.map((c) => [c, 0]));
  for (const m of played) {
    const [hp, ap] =
      m.homeScore! > m.awayScore! ? [3, 0]
      : m.homeScore! < m.awayScore! ? [0, 3]
      : [1, 1];
    basePoints.set(m.homeCode, basePoints.get(m.homeCode)! + hp);
    basePoints.set(m.awayCode, basePoints.get(m.awayCode)! + ap);
  }

  /**
   * 잔여 전체 결과(remaining)에서 team의 승점 기준 best/worst 순위.
   * 동률(같은 승점) 팀은 득실차 미정이므로 best=동률 위, worst=동률 아래.
   */
  const ranksFor = (assigned: Array<{ m: Match; o: Outcome }>): {
    best: number;
    worst: number;
  } => {
    const pts = new Map(basePoints);
    for (const { m, o } of assigned) {
      const [hp, ap] = pointsForOutcome(o);
      pts.set(m.homeCode, pts.get(m.homeCode)! + hp);
      pts.set(m.awayCode, pts.get(m.awayCode)! + ap);
    }
    const my = pts.get(team.code)!;
    let more = 0;
    let equal = 0;
    for (const c of codes) {
      if (c === team.code) continue;
      const p = pts.get(c)!;
      if (p > my) more++;
      else if (p === my) equal++;
    }
    return { best: 1 + more, worst: 1 + more + equal };
  };

  const combos: ScenarioCombo[] = [];
  let totalCount = 0;
  let guaranteedCount = 0; // worst≤2 (득실 무관 직행 확정)
  let possibleCount = 0; // best≤2 (득실 따라 직행 가능)
  let canBeThird = false;
  let globalBest = 4;
  let globalWorst = 1;

  // 자기 다음경기 결과별 집계(필요조건 문구 생성용).
  type NextAgg = { total: number; guaranteed: number; possible: number };
  const byNext: Record<'W' | 'D' | 'L', NextAgg> = {
    W: { total: 0, guaranteed: 0, possible: 0 },
    D: { total: 0, guaranteed: 0, possible: 0 },
    L: { total: 0, guaranteed: 0, possible: 0 },
  };
  const nextMatch = own[0];
  const nextIsHome = nextMatch ? nextMatch.homeCode === team.code : false;

  for (const ownCombo of ownCombos) {
    const ownOutcomes: Record<string, 'W' | 'D' | 'L'> = {};
    const ownLabels: Record<string, string> = {};
    const ownAssigned = own.map((m, i) => {
      const isHome = m.homeCode === team.code;
      const o = ownCombo[i];
      ownOutcomes[m.id] = outcomeToTeamResult(isHome, o);
      const oppCode = isHome ? m.awayCode : m.homeCode;
      ownLabels[m.id] = `vs ${labelFor(oppCode)}`;
      return { m, o };
    });

    let rowBest = 4;
    let rowWorst = 1;
    let guaranteedAll = true;
    let possibleSome = false;
    const nextResult = nextMatch
      ? outcomeToTeamResult(nextIsHome, ownCombo[0])
      : null;

    for (const otherCombo of otherCombos) {
      const otherAssigned = others.map((m, i) => ({ m, o: otherCombo[i] }));
      const { best, worst } = ranksFor([...ownAssigned, ...otherAssigned]);

      rowBest = Math.min(rowBest, best);
      rowWorst = Math.max(rowWorst, worst);
      const g = worst <= 2;
      const p = best <= 2;
      if (!g) guaranteedAll = false;
      if (p) possibleSome = true;
      if (best <= 3 && worst >= 3) canBeThird = true;

      totalCount++;
      if (g) guaranteedCount++;
      if (p) possibleCount++;

      if (nextResult) {
        byNext[nextResult].total++;
        if (g) byNext[nextResult].guaranteed++;
        if (p) byNext[nextResult].possible++;
      }
    }

    globalBest = Math.min(globalBest, rowBest);
    globalWorst = Math.max(globalWorst, rowWorst);

    combos.push({
      outcomes: ownOutcomes,
      labels: ownLabels,
      rankBest: rowBest,
      rankWorst: rowWorst,
      top2Guaranteed: guaranteedAll,
      top2Possible: possibleSome,
    });
  }

  const alwaysTop2 = totalCount > 0 && guaranteedCount === totalCount;
  const neverTop2 = possibleCount === 0;
  // 직행 "확정" 비율(득실 무관). UI에 "약 X%에서 직행 확정"으로 표기.
  const top2Ratio = totalCount > 0 ? guaranteedCount / totalCount : 0;

  // ── 상태 판정 ─────────────────────────────────────────────
  let status: TeamScenario['status'];
  if (alwaysTop2) status = 'CLINCHED';
  else if (neverTop2 && !canBeThird) status = 'ELIMINATED';
  else if (neverTop2 && mcAdvance < EPS) status = 'ELIMINATED';
  else status = 'CONTENDER';

  // ── 한국어 요약/조건 ──────────────────────────────────────
  const { summaryKo, requiredConditionsKo } = describe({
    team,
    status,
    alwaysFirst: globalWorst === 1,
    globalBest,
    globalWorst,
    top2Ratio,
    canBeThird,
    mcAdvance,
    nextMatch,
    nextIsHome,
    byNext,
    labelFor,
    hasOwnRemaining: own.length > 0,
  });

  return {
    code: team.code,
    group,
    status,
    summaryKo,
    requiredConditionsKo,
    remainingMatches: own.length,
    top2Ratio,
    combos,
  };
}

interface DescribeArgs {
  team: Team;
  status: TeamScenario['status'];
  alwaysFirst: boolean;
  globalBest: number;
  globalWorst: number;
  top2Ratio: number;
  canBeThird: boolean;
  mcAdvance: number;
  nextMatch?: Match;
  nextIsHome: boolean;
  byNext: Record<
    'W' | 'D' | 'L',
    { total: number; guaranteed: number; possible: number }
  >;
  labelFor: (code: string) => string;
  hasOwnRemaining: boolean;
}

function pct(x: number): string {
  return `${(x * 100).toFixed(1)}%`;
}

function describe(a: DescribeArgs): {
  summaryKo: string;
  requiredConditionsKo: string[];
} {
  const conds: string[] = [];
  const oppLabel = a.nextMatch
    ? a.labelFor(a.nextIsHome ? a.nextMatch.awayCode : a.nextMatch.homeCode)
    : '';

  if (a.status === 'CLINCHED') {
    const summary = a.alwaysFirst
      ? '조 1위 진출 확정 🥇'
      : '16강 진출 확정 ✅';
    conds.push('남은 경기 결과와 무관하게 32강(16강 토너먼트) 진출이 확정되었습니다.');
    if (!a.alwaysFirst && a.globalBest === 1) {
      conds.push('결과에 따라 조 1위까지 노릴 수 있습니다.');
    }
    return { summaryKo: summary, requiredConditionsKo: conds };
  }

  if (a.status === 'ELIMINATED') {
    conds.push('남은 모든 경우의 수에서 32강 진출이 불가능합니다.');
    return { summaryKo: '탈락 확정 ❌', requiredConditionsKo: conds };
  }

  // CONTENDER
  const winGuarantee =
    a.byNext.W.total > 0 && a.byNext.W.guaranteed === a.byNext.W.total;
  const drawGuarantee =
    a.byNext.D.total > 0 && a.byNext.D.guaranteed === a.byNext.D.total;
  const winPossible = a.byNext.W.possible > 0;
  const drawPossible = a.byNext.D.possible > 0;

  if (a.hasOwnRemaining && a.nextMatch) {
    if (drawGuarantee) {
      conds.push(`다음 경기(vs ${oppLabel}) 비기기만 해도 16강 직행 확정 🔒`);
    } else if (winGuarantee) {
      conds.push(`다음 경기(vs ${oppLabel}) 승리 시 16강 직행 확정 🔒`);
      if (drawPossible) conds.push('무승부 시에도 타 경기 결과에 따라 진출 가능');
      else conds.push('비기거나 지면 타 경기 결과에 의존');
    } else if (winPossible) {
      conds.push(`다음 경기(vs ${oppLabel}) 승리 시 자력 16강 직행 가능`);
      conds.push('단, 득실차·타 경기 결과에 따라 갈릴 수 있음');
    } else {
      conds.push(`다음 경기(vs ${oppLabel}) 결과만으로는 직행이 확정되지 않음`);
    }
  }

  if (a.top2Ratio > 0 && a.top2Ratio < 1) {
    conds.push(`잔여경기 경우의 수 중 약 ${pct(a.top2Ratio)} 에서 득실 무관 1·2위 직행 확정`);
  }
  if (a.canBeThird) {
    conds.push('조 3위 시 각 조 3위 중 상위 8팀(와일드카드)에 들어야 진출 — 타 조 결과 의존');
  }
  conds.push(`종합 진출 확률(시뮬레이션): 약 ${pct(a.mcAdvance)}`);

  let summary: string;
  if (drawGuarantee || winGuarantee) summary = '진출 매우 유력 🟢';
  else if (a.mcAdvance >= 0.5) summary = '진출 유력 🟢';
  else if (a.mcAdvance >= 0.2) summary = '진출 경쟁 중 🟡';
  else summary = '진출 어려움 🟠';

  return { summaryKo: summary, requiredConditionsKo: conds };
}
