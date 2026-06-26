import { describe, it, expect } from 'vitest';
import {
  parseSportsDbEvents,
  parseFootballDataMatches,
  findFixtureByPair,
  mapTeam,
} from '../fetch-results.ts';

describe('팀/경기 매핑', () => {
  it('별칭으로 팀 코드를 찾는다', () => {
    expect(mapTeam({ name: 'South Korea' })).toBe('KOR');
    expect(mapTeam({ name: 'Czechia' })).toBe('CZE');
    expect(mapTeam({ tla: 'MEX' })).toBe('MEX');
    expect(mapTeam({ name: '존재하지않는팀' })).toBeNull();
  });

  it('두 팀 코드쌍으로 fixture를 찾는다(순서 무관)', () => {
    const f1 = findFixtureByPair('MEX', 'RSA');
    const f2 = findFixtureByPair('RSA', 'MEX');
    expect(f1?.id).toBe('A-MD1-1');
    expect(f2?.id).toBe('A-MD1-1');
  });
});

describe('parseSportsDbEvents', () => {
  it('이벤트를 우리 matchId/스코어로 정규화', () => {
    const recs = parseSportsDbEvents([
      {
        strHomeTeam: 'Mexico', strAwayTeam: 'South Africa',
        intHomeScore: '2', intAwayScore: '1', strStatus: 'Match Finished',
        strTimestamp: '2026-06-11 18:00:00',
      },
    ]);
    expect(recs).toHaveLength(1);
    expect(recs[0]).toMatchObject({
      id: 'A-MD1-1', homeScore: 2, awayScore: 1, status: 'FINISHED',
    });
    expect(recs[0].utcDate).toBe('2026-06-11T18:00:00.000Z');
  });

  it('소스 홈/원정이 우리 fixture와 반대면 스코어를 뒤집는다', () => {
    // 우리 fixture A-MD1-2 = KOR(home) vs CZE(away)
    const recs = parseSportsDbEvents([
      {
        strHomeTeam: 'Czechia', strAwayTeam: 'Korea Republic',
        intHomeScore: '0', intAwayScore: '3', strStatus: 'FT',
      },
    ]);
    expect(recs[0].id).toBe('A-MD1-2');
    expect(recs[0].homeScore).toBe(3); // KOR
    expect(recs[0].awayScore).toBe(0); // CZE
  });

  it('스코어 없으면 SCHEDULED', () => {
    const recs = parseSportsDbEvents([
      { strHomeTeam: 'Mexico', strAwayTeam: 'South Africa', intHomeScore: '', intAwayScore: '' },
    ]);
    expect(recs[0].status).toBe('SCHEDULED');
    expect(recs[0].homeScore).toBeNull();
  });
});

describe('parseFootballDataMatches', () => {
  it('GROUP_STAGE 경기를 정규화하고 비그룹 단계는 건너뛴다', () => {
    const recs = parseFootballDataMatches([
      {
        stage: 'GROUP_STAGE', status: 'FINISHED',
        homeTeam: { tla: 'MEX' }, awayTeam: { tla: 'RSA' },
        score: { fullTime: { home: 1, away: 0 } },
        utcDate: '2026-06-11T18:00:00Z',
      },
      {
        stage: 'LAST_16', status: 'SCHEDULED',
        homeTeam: { tla: 'MEX' }, awayTeam: { tla: 'BRA' },
        score: { fullTime: { home: null, away: null } },
      },
    ]);
    expect(recs).toHaveLength(1);
    expect(recs[0]).toMatchObject({ id: 'A-MD1-1', homeScore: 1, awayScore: 0, status: 'FINISHED' });
  });
});
