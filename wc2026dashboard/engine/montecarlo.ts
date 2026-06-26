import type {
  GroupLetter,
  Match,
  StandingRow,
  Team,
  TeamProbability,
} from './types.ts';
import { hasScore, rankGroup, rankThirdPlaces } from './standings.ts';
import { mulberry32, simulateScore } from './strength.ts';

interface Tally {
  win: number;
  runnerUp: number;
  thirdAdv: number;
  thirdOut: number;
  fourth: number;
  pointsSum: number;
  rankSum: number;
}

function emptyTally(): Tally {
  return {
    win: 0, runnerUp: 0, thirdAdv: 0, thirdOut: 0,
    fourth: 0, pointsSum: 0, rankSum: 0,
  };
}

export interface MonteCarloOptions {
  simulations?: number;
  seed?: number;
}

/**
 * 잔여 조별경기를 N회 시뮬레이션하여 팀별 진출 확률을 계산한다.
 * 매 시뮬레이션마다 12개 조 순위 + 조 3위 8팀 와일드카드까지 확정한다.
 */
export function runMonteCarlo(
  teams: Team[],
  groups: Record<string, string[]>,
  matches: Match[],
  opts: MonteCarloOptions = {},
): TeamProbability[] {
  const N = opts.simulations ?? 50000;
  const rng = mulberry32(opts.seed ?? 0x9e3779b9);

  const teamMap = new Map(teams.map((t) => [t.code, t]));
  // 입력을 건드리지 않도록 작업용 복제본 사용.
  const work: Match[] = matches.map((m) => ({ ...m }));
  const remaining = work.filter((m) => !hasScore(m));
  const groupEntries = Object.entries(groups) as [GroupLetter, string[]][];
  const byGroup = new Map<GroupLetter, Match[]>(
    groupEntries.map(([g]) => [g, work.filter((m) => m.group === g)]),
  );

  const tallies = new Map<string, Tally>(
    teams.map((t) => [t.code, emptyTally()]),
  );

  for (let s = 0; s < N; s++) {
    for (const m of remaining) {
      const [hs, as] = simulateScore(
        teamMap.get(m.homeCode)!,
        teamMap.get(m.awayCode)!,
        rng,
      );
      m.homeScore = hs;
      m.awayScore = as;
    }

    const thirds: StandingRow[] = [];
    const ranked: StandingRow[][] = [];
    for (const [g, codes] of groupEntries) {
      const rows = rankGroup(g, codes, byGroup.get(g)!, rng);
      ranked.push(rows);
      thirds.push(rows[2]);
      for (const r of rows) {
        const t = tallies.get(r.code)!;
        t.pointsSum += r.points;
        t.rankSum += r.rank;
      }
    }

    const { qualified } = rankThirdPlaces(thirds, rng);

    for (const rows of ranked) {
      const t1 = tallies.get(rows[0].code)!;
      t1.win++;
      const t2 = tallies.get(rows[1].code)!;
      t2.runnerUp++;
      const third = tallies.get(rows[2].code)!;
      if (qualified.has(rows[2].code)) third.thirdAdv++;
      else third.thirdOut++;
      const t4 = tallies.get(rows[3].code)!;
      t4.fourth++;
    }
  }

  const out: TeamProbability[] = teams.map((t) => {
    const c = tallies.get(t.code)!;
    return {
      code: t.code,
      group: t.group,
      winGroup: c.win / N,
      runnerUp: c.runnerUp / N,
      thirdAdvance: c.thirdAdv / N,
      eliminated: (c.thirdOut + c.fourth) / N,
      advance: (c.win + c.runnerUp + c.thirdAdv) / N,
      expectedPoints: c.pointsSum / N,
      expectedRank: c.rankSum / N,
    };
  });
  return out;
}
