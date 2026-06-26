import type { GroupLetter, Match, StandingRow } from './types.ts';

/** 점수가 입력된(혹은 시뮬레이션된) 경기만 집계 대상으로 본다. */
export function hasScore(m: Match): boolean {
  return m.homeScore !== null && m.awayScore !== null;
}

interface Acc {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

function emptyAcc(): Acc {
  return { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
}

/**
 * 주어진 팀 집합 내부의 경기만 집계한다.
 * codes를 클러스터 부분집합으로 주면 승자승(head-to-head) 미니리그가 된다.
 */
function accumulate(codes: string[], matches: Match[]): Map<string, Acc> {
  const set = new Set(codes);
  const table = new Map<string, Acc>();
  for (const c of codes) table.set(c, emptyAcc());

  for (const m of matches) {
    if (!hasScore(m)) continue;
    if (!set.has(m.homeCode) || !set.has(m.awayCode)) continue;

    const h = table.get(m.homeCode)!;
    const a = table.get(m.awayCode)!;
    const hs = m.homeScore!;
    const as = m.awayScore!;
    h.played++; a.played++;
    h.gf += hs; h.ga += as;
    a.gf += as; a.ga += hs;
    if (hs > as) { h.won++; h.points += 3; a.lost++; }
    else if (hs < as) { a.won++; a.points += 3; h.lost++; }
    else { h.drawn++; a.drawn++; h.points++; a.points++; }
  }
  return table;
}

function toRow(group: GroupLetter, code: string, acc: Acc): StandingRow {
  return {
    code,
    group,
    played: acc.played,
    won: acc.won,
    drawn: acc.drawn,
    lost: acc.lost,
    gf: acc.gf,
    ga: acc.ga,
    gd: acc.gf - acc.ga,
    points: acc.points,
    rank: 0,
  };
}

/** 전체기준 1차 비교: 승점 → 득실차 → 다득점. */
function cmpOverall(a: StandingRow, b: StandingRow): number {
  if (b.points !== a.points) return b.points - a.points;
  if (b.gd !== a.gd) return b.gd - a.gd;
  if (b.gf !== a.gf) return b.gf - a.gf;
  return 0;
}

/**
 * 한 조의 순위를 FIFA 규정 순서로 결정한다.
 * 승점 → 득실차 → 다득점 → (동률팀 간) 승자승 승점/득실/득점 → 추첨.
 * rng가 주어지면 최종 동률을 무작위로(추첨), 아니면 코드 알파벳순으로 깬다.
 */
export function rankGroup(
  group: GroupLetter,
  codes: string[],
  matches: Match[],
  rng?: () => number,
): StandingRow[] {
  const overall = accumulate(codes, matches);
  const rows = codes.map((c) => toRow(group, c, overall.get(c)!));

  rows.sort(cmpOverall);

  // 전체기준이 동일한 클러스터끼리 승자승 미니리그로 재정렬.
  const result: StandingRow[] = [];
  let i = 0;
  while (i < rows.length) {
    let j = i + 1;
    while (j < rows.length && cmpOverall(rows[i], rows[j]) === 0) j++;
    const cluster = rows.slice(i, j);
    if (cluster.length > 1) {
      const h2h = accumulate(cluster.map((r) => r.code), matches);
      cluster.sort((a, b) => {
        const ha = h2h.get(a.code)!;
        const hb = h2h.get(b.code)!;
        if (hb.points !== ha.points) return hb.points - ha.points;
        const gda = ha.gf - ha.ga;
        const gdb = hb.gf - hb.ga;
        if (gdb !== gda) return gdb - gda;
        if (hb.gf !== ha.gf) return hb.gf - ha.gf;
        // 페어플레이(카드) 데이터는 미보유 → 추첨/알파벳순.
        if (rng) return rng() - 0.5;
        return a.code < b.code ? -1 : 1;
      });
    }
    result.push(...cluster);
    i = j;
  }

  result.forEach((r, idx) => (r.rank = idx + 1));
  return result;
}

/**
 * 12개 조 3위팀을 교차 비교해 상위 8팀(와일드카드)을 가린다.
 * 승점 → 득실차 → 다득점 → 추첨. 진출하는 8팀의 코드 Set을 반환.
 */
export function rankThirdPlaces(
  thirdRows: StandingRow[],
  rng?: () => number,
): { ordered: StandingRow[]; qualified: Set<string> } {
  const ordered = [...thirdRows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    if (rng) return rng() - 0.5;
    return a.code < b.code ? -1 : 1;
  });
  const qualified = new Set(ordered.slice(0, 8).map((r) => r.code));
  return { ordered, qualified };
}

/** 편의: matches에서 그룹별 순위표를 모두 만든다. */
export function buildAllStandings(
  groups: Record<string, string[]>,
  matches: Match[],
): Record<string, StandingRow[]> {
  const out: Record<string, StandingRow[]> = {};
  for (const [g, codes] of Object.entries(groups)) {
    const groupMatches = matches.filter((m) => m.group === g);
    out[g] = rankGroup(g as GroupLetter, codes, groupMatches);
  }
  return out;
}
