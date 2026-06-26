import { describe, it, expect } from 'vitest';
import type { GroupLetter, Match, StandingRow, Team, TeamProbability } from '../types.ts';
import { rankGroup, rankThirdPlaces } from '../standings.ts';
import { runMonteCarlo } from '../montecarlo.ts';
import { buildScenarios } from '../scenarios.ts';

function m(
  id: string,
  md: 1 | 2 | 3,
  home: string,
  away: string,
  hs: number | null = null,
  as: number | null = null,
  group: GroupLetter = 'A',
): Match {
  return {
    id, group, matchday: md, homeCode: home, awayCode: away,
    utcDate: '2026-06-11T18:00:00.000Z',
    status: hs === null ? 'SCHEDULED' : 'FINISHED',
    homeScore: hs, awayScore: as,
  };
}

function team(code: string, rating = 1500, group: GroupLetter = 'A'): Team {
  return { code, group, pot: 1, nameKo: code, nameEn: code, flag: '🏳️', rating };
}

describe('rankGroup 기본/득실차 정렬', () => {
  it('승점 → 득실차 → 다득점 순으로 정렬한다', () => {
    const codes = ['A', 'B', 'C', 'D'];
    const matches = [
      m('1', 1, 'A', 'B', 1, 0),
      m('2', 1, 'C', 'D', 0, 1),
      m('3', 2, 'A', 'C', 2, 0),
      m('4', 2, 'B', 'D', 1, 0),
      m('5', 3, 'A', 'D', 1, 0),
      m('6', 3, 'B', 'C', 1, 0),
    ];
    const rows = rankGroup('A', codes, matches);
    // A 9pts 1위
    expect(rows[0].code).toBe('A');
    expect(rows[0].points).toBe(9);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
  });
});

describe('rankGroup 승자승(head-to-head)', () => {
  it('승점·득실차·득점이 모두 같으면 맞대결 승자를 위로 둔다', () => {
    const codes = ['A', 'B', 'C', 'D'];
    // B가 A를 2-1로 이김. A·B 모두 6pts, GD+1, GF3 동률 → B가 위.
    const matches = [
      m('1', 1, 'A', 'B', 1, 2), // B win
      m('2', 1, 'A', 'C', 1, 0),
      m('3', 2, 'A', 'D', 1, 0),
      m('4', 2, 'B', 'C', 1, 0),
      m('5', 3, 'B', 'D', 0, 1),
      m('6', 3, 'C', 'D', 0, 0),
    ];
    const rows = rankGroup('A', codes, matches);
    const a = rows.find((r) => r.code === 'A')!;
    const b = rows.find((r) => r.code === 'B')!;
    expect(a.points).toBe(6);
    expect(b.points).toBe(6);
    expect(a.gd).toBe(1);
    expect(b.gd).toBe(1);
    // 알파벳순이면 A가 위지만, 승자승으로 B가 위여야 한다.
    expect(b.rank).toBeLessThan(a.rank);
    expect(rows[0].code).toBe('B');
    expect(rows[1].code).toBe('A');
  });
});

describe('rankThirdPlaces 상위 8팀', () => {
  it('12개 조 3위 중 승점/득실 상위 8팀만 진출시킨다', () => {
    const rows: StandingRow[] = Array.from({ length: 12 }, (_, i) => ({
      code: `T${i}`, group: 'A', played: 3, won: 0, drawn: 0, lost: 0,
      gf: 0, ga: 0, gd: 0, points: 12 - i, rank: 3,
    }));
    const { qualified, ordered } = rankThirdPlaces(rows);
    expect(qualified.size).toBe(8);
    expect(ordered[0].code).toBe('T0'); // 최다승점
    expect(qualified.has('T0')).toBe(true);
    expect(qualified.has('T11')).toBe(false); // 최저승점 탈락
  });
});

describe('buildScenarios 진출 확정/탈락 판정', () => {
  const codes = ['A', 'B', 'C', 'D'];
  const teams = codes.map((c) => team(c));
  // MD1,2 종료: A·B 6pts, C·D 0pts. MD3(A-B, C-D) 잔여.
  const matches = [
    m('1', 1, 'A', 'C', 1, 0),
    m('2', 1, 'B', 'D', 1, 0),
    m('3', 2, 'A', 'D', 1, 0),
    m('4', 2, 'B', 'C', 1, 0),
    m('5', 3, 'A', 'B'),
    m('6', 3, 'C', 'D'),
  ];
  const groups = { A: codes };

  it('A는 잔여결과 무관 16강 진출 확정(CLINCHED)', () => {
    const probs: TeamProbability[] = codes.map((c) => ({
      code: c, group: 'A', advance: c === 'A' || c === 'B' ? 1 : 0,
      winGroup: 0, runnerUp: 0, thirdAdvance: 0, eliminated: 0,
      expectedPoints: 0, expectedRank: 0,
    }));
    const sc = buildScenarios({ teams, groups, matches, probabilities: probs });
    const a = sc.find((s) => s.code === 'A')!;
    expect(a.status).toBe('CLINCHED');
    expect(a.top2Ratio).toBe(1);
  });

  it('C는 1·2위 불가 + 와일드카드 확률 0 → 탈락(ELIMINATED)', () => {
    const probs: TeamProbability[] = codes.map((c) => ({
      code: c, group: 'A', advance: 0,
      winGroup: 0, runnerUp: 0, thirdAdvance: 0, eliminated: 1,
      expectedPoints: 0, expectedRank: 0,
    }));
    const sc = buildScenarios({ teams, groups, matches, probabilities: probs });
    const c = sc.find((s) => s.code === 'C')!;
    expect(c.status).toBe('ELIMINATED');
    expect(c.top2Ratio).toBe(0);
  });
});

describe('buildScenarios 득실차 의존 구간 정밀 판정', () => {
  it('동률 가능 조합은 직행 확정이 아니라 직행 가능(득실 의존)으로 표시', () => {
    const codes = ['A', 'B', 'C', 'D'];
    const teams = codes.map((c) => team(c));
    // MD1,2 후: A3 B3 C6 D0. 잔여 MD3: D-A, B-C.
    const matches = [
      m('1', 1, 'A', 'B', 1, 0),
      m('2', 1, 'C', 'D', 1, 0),
      m('3', 2, 'C', 'A', 1, 0),
      m('4', 2, 'B', 'D', 1, 0),
      m('5', 3, 'D', 'A'),
      m('6', 3, 'B', 'C'),
    ];
    const probs: TeamProbability[] = codes.map((c) => ({
      code: c, group: 'A', advance: 0.5,
      winGroup: 0, runnerUp: 0, thirdAdvance: 0, eliminated: 0,
      expectedPoints: 0, expectedRank: 0,
    }));
    const sc = buildScenarios({ teams, groups: { A: codes }, matches, probabilities: probs });
    const a = sc.find((s) => s.code === 'A')!;
    expect(a.status).toBe('CONTENDER');
    // A가 D를 이기는(원정승='W') 조합: B가 C를 이기면 A·B·C 6점 동률 → 득실로 갈림.
    const winCombo = a.combos.find((c) => c.outcomes['5'] === 'W')!;
    expect(winCombo.top2Possible).toBe(true);
    expect(winCombo.top2Guaranteed).toBe(false); // 득실 무관 확정은 아님
    expect(winCombo.rankWorst).toBe(3); // 최악의 경우(득실 밀리면) 3위
    expect(winCombo.rankBest).toBe(1);
  });
});

describe('runMonteCarlo 확률 합/단조성', () => {
  it('확률이 0~1이고 강팀의 진출확률이 약팀보다 높다', () => {
    const codes = ['STR', 'MID', 'WK1', 'WK2'];
    const teams: Team[] = [
      team('STR', 1900), team('MID', 1600), team('WK1', 1300), team('WK2', 1250),
    ];
    const matches = [
      m('1', 1, 'STR', 'MID'), m('2', 1, 'WK1', 'WK2'),
      m('3', 2, 'STR', 'WK1'), m('4', 2, 'WK2', 'MID'),
      m('5', 3, 'WK2', 'STR'), m('6', 3, 'MID', 'WK1'),
    ];
    const probs = runMonteCarlo(teams, { A: codes }, matches, { simulations: 4000, seed: 7 });
    const str = probs.find((p) => p.code === 'STR')!;
    const wk = probs.find((p) => p.code === 'WK2')!;
    for (const p of probs) {
      expect(p.advance).toBeGreaterThanOrEqual(0);
      expect(p.advance).toBeLessThanOrEqual(1);
    }
    expect(str.advance).toBeGreaterThan(wk.advance);
  });
});
