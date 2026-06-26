/**
 * data/teams.json + data/groups.json 으로부터 72개 조별리그 경기 일정을 생성한다.
 *
 * FIFA 표준 4팀 라운드로빈(시드 포지션 1~4 기준):
 *   MD1: 1v2, 3v4   |   MD2: 1v3, 4v2   |   MD3: 4v1, 2v3
 *
 * 날짜/시각은 2026 조별리그 기간(6/11~6/27)에 맞춘 대표값으로, API 연동 시
 * fetch-results 가 실제 utcDate/스코어로 덮어쓴다.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GroupLetter, Match } from '../engine/types.ts';

const root = process.cwd();
const groupsData = JSON.parse(
  readFileSync(resolve(root, 'data/groups.json'), 'utf8'),
) as { groups: Record<string, string[]> };

// 포지션(1-based) 쌍, 홈 먼저.
const PATTERN: Record<1 | 2 | 3, Array<[number, number]>> = {
  1: [[1, 2], [3, 4]],
  2: [[1, 3], [4, 2]],
  3: [[4, 1], [2, 3]],
};

function isoUtc(year: number, month: number, day: number, hour: number): string {
  const d = new Date(Date.UTC(year, month - 1, day, hour, 0, 0));
  return d.toISOString();
}

const matches: Match[] = [];
const groupEntries = Object.entries(groupsData.groups);

groupEntries.forEach(([group, codes], gi) => {
  const md1Day = 11 + Math.floor(gi / 2); // 6/11~6/16
  const dayFor = (md: 1 | 2 | 3) =>
    md === 1 ? md1Day : md === 2 ? md1Day + 5 : md1Day + 11;

  ([1, 2, 3] as const).forEach((md) => {
    PATTERN[md].forEach(([hp, ap], idx) => {
      const hour = idx === 0 ? 18 : 21; // UTC; KST는 +9
      matches.push({
        id: `${group}-MD${md}-${idx + 1}`,
        group: group as GroupLetter,
        matchday: md,
        homeCode: codes[hp - 1],
        awayCode: codes[ap - 1],
        utcDate: isoUtc(2026, 6, dayFor(md), hour),
        status: 'SCHEDULED',
        homeScore: null,
        awayScore: null,
      });
    });
  });
});

const out = {
  _comment:
    '조별리그 72경기. canonical 라운드로빈으로 생성. 실제 일정/스코어는 fetch-results가 갱신.',
  matches,
};
writeFileSync(
  resolve(root, 'data/fixtures.json'),
  JSON.stringify(out, null, 2) + '\n',
);
console.log(`생성 완료: ${matches.length}경기 → data/fixtures.json`);
