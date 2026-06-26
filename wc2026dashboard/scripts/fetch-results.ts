/**
 * 외부 무료 소스에서 2026 월드컵 조별리그 스코어를 받아
 * public/data/results.json (matchId -> 스코어/상태) 오버레이로 저장한다.
 *
 * 소스 선택(SOURCE 환경변수):
 *   - 'thesportsdb'(기본): TheSportsDB 무료 API. 가입 없이 테스트키('3')로도 동작.
 *       SPORTSDB_KEY(기본 '3'), SPORTSDB_LEAGUE_ID(미지정 시 자동 탐색),
 *       SPORTSDB_SEASON(기본 '2026').
 *   - 'footballdata': football-data.org. FOOTBALL_DATA_API_KEY 필요.
 *   - 'none': 외부 호출 없이 종료.
 *
 * 어느 소스든 (두 팀 코드쌍)으로 내장 fixtures 와 매칭해 우리 matchId 로 정규화한다.
 * 실패/미커버리지여도 종료코드 0 으로 끝나고 기존 results.json 을 유지한다.
 * 매핑 로직은 순수 함수라 import 시 네트워크를 호출하지 않는다(테스트 가능).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import type { Match, MatchStatus, Team } from '../engine/types.ts';

const root = process.cwd();

function loadJson<T>(rel: string): T {
  return JSON.parse(readFileSync(resolve(root, rel), 'utf8')) as T;
}

const { teams } = loadJson<{ teams: Team[] }>('data/teams.json');
const { matches: fixtures } = loadJson<{ matches: Match[] }>('data/fixtures.json');

// ── 팀 식별: FIFA tla(=우리 code) 또는 영문명/별칭 ─────────────
const ALIASES: Record<string, string> = {
  'korea republic': 'KOR', 'south korea': 'KOR', korea: 'KOR',
  usa: 'USA', 'united states': 'USA',
  'ir iran': 'IRN', iran: 'IRN',
  czechia: 'CZE', 'czech republic': 'CZE',
  turkiye: 'TUR', turkey: 'TUR',
  'cote divoire': 'CIV', "cote d'ivoire": 'CIV', 'ivory coast': 'CIV',
  'cabo verde': 'CPV', 'cape verde': 'CPV',
  'dr congo': 'COD', 'congo dr': 'COD', 'democratic republic of congo': 'COD',
  curacao: 'CUW',
  'bosnia and herzegovina': 'BIH', 'bosnia herzegovina': 'BIH', bosnia: 'BIH',
  'south africa': 'RSA', 'saudi arabia': 'KSA',
  'new zealand': 'NZL',
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z ]/g, '')
    .trim();

const byTla = new Map(teams.map((t) => [t.code.toUpperCase(), t.code]));
const byName = new Map<string, string>();
for (const t of teams) byName.set(norm(t.nameEn), t.code);
for (const [k, v] of Object.entries(ALIASES)) byName.set(k, v);

export function mapTeam(api: { tla?: string; name?: string; shortName?: string }): string | null {
  if (api.tla && byTla.has(api.tla.toUpperCase())) return byTla.get(api.tla.toUpperCase())!;
  for (const n of [api.shortName, api.name]) {
    if (n && byName.has(norm(n))) return byName.get(norm(n))!;
  }
  return null;
}

/** 두 팀 코드쌍으로 fixture를 찾는다(조별리그에서 한 쌍은 단 한 번 만남). */
export function findFixtureByPair(a: string, b: string): Match | null {
  return (
    fixtures.find(
      (f) =>
        (f.homeCode === a && f.awayCode === b) ||
        (f.homeCode === b && f.awayCode === a),
    ) ?? null
  );
}

export interface OverlayRecord {
  id: string;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  utcDate?: string;
}

type Overlay = Record<
  string,
  { homeScore: number | null; awayScore: number | null; status: MatchStatus; utcDate?: string }
>;

/** 우리 fixture 방향에 맞춰 (home,away) 스코어를 정렬해 OverlayRecord 생성. */
function toRecord(
  fixture: Match,
  srcHome: string,
  hs: number | null,
  as: number | null,
  status: MatchStatus,
  utcDate?: string,
): OverlayRecord {
  let h = hs;
  let a = as;
  if (fixture.homeCode !== srcHome && h !== null && a !== null) [h, a] = [a, h];
  return { id: fixture.id, homeScore: h, awayScore: a, status, utcDate };
}

// ── football-data.org 파서 ────────────────────────────────────
function fdStatus(s: string): MatchStatus {
  const up = (s ?? '').toUpperCase();
  const allowed: MatchStatus[] = [
    'SCHEDULED', 'TIMED', 'IN_PLAY', 'PAUSED', 'FINISHED',
    'SUSPENDED', 'POSTPONED', 'CANCELLED',
  ];
  return (allowed as string[]).includes(up) ? (up as MatchStatus) : 'SCHEDULED';
}

export function parseFootballDataMatches(apiMatches: any[]): OverlayRecord[] {
  const out: OverlayRecord[] = [];
  for (const am of apiMatches) {
    const stage = String(am.stage ?? '');
    if (stage && !stage.toUpperCase().includes('GROUP')) continue;
    const home = mapTeam(am.homeTeam ?? {});
    const away = mapTeam(am.awayTeam ?? {});
    if (!home || !away) continue;
    const fixture = findFixtureByPair(home, away);
    if (!fixture) continue;
    const ft = am.score?.fullTime ?? {};
    out.push(
      toRecord(fixture, home, ft.home ?? null, ft.away ?? null, fdStatus(am.status), am.utcDate),
    );
  }
  return out;
}

// ── TheSportsDB 파서 ──────────────────────────────────────────
function sdbStatus(ev: any): MatchStatus {
  const raw = String(ev.strStatus ?? ev.strProgress ?? '').toUpperCase().trim();
  if (['FT', 'AET', 'PEN', 'MATCH FINISHED', 'FINISHED'].includes(raw)) return 'FINISHED';
  if (['HT', 'HALF TIME', 'HALFTIME'].includes(raw)) return 'PAUSED';
  if (['1H', '2H', 'LIVE', 'ET', 'IN PLAY', 'PLAYING'].includes(raw)) return 'IN_PLAY';
  if (['PP', 'POSTP', 'POSTPONED'].includes(raw)) return 'POSTPONED';
  if (['CANC', 'CANCELLED'].includes(raw)) return 'CANCELLED';
  // 스코어가 있으면 종료로 간주(테스트키 응답이 status를 비우는 경우 대비).
  const hasScore = ev.intHomeScore != null && ev.intHomeScore !== '';
  return hasScore ? 'FINISHED' : 'SCHEDULED';
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function parseSportsDbEvents(events: any[]): OverlayRecord[] {
  const out: OverlayRecord[] = [];
  for (const ev of events) {
    const home = mapTeam({ name: ev.strHomeTeam });
    const away = mapTeam({ name: ev.strAwayTeam });
    if (!home || !away) continue;
    const fixture = findFixtureByPair(home, away);
    if (!fixture) continue;
    const utc = ev.strTimestamp
      ? new Date(String(ev.strTimestamp).replace(' ', 'T') + 'Z').toISOString()
      : undefined;
    out.push(
      toRecord(fixture, home, num(ev.intHomeScore), num(ev.intAwayScore), sdbStatus(ev), utc),
    );
  }
  return out;
}

// ── 네트워크 호출부(직접 실행 시에만) ─────────────────────────
async function getJson(url: string, headers?: Record<string, string>): Promise<any | null> {
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.warn(`응답 ${res.status} ${res.statusText} → 건너뜀: ${url}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn('호출 실패 → 건너뜀:', (err as Error).message);
    return null;
  }
}

async function discoverSportsDbLeague(key: string): Promise<string | null> {
  const j = await getJson(`https://www.thesportsdb.com/api/v1/json/${key}/all_leagues.php`);
  const leagues: any[] = j?.leagues ?? [];
  const hit = leagues.find(
    (l) =>
      String(l.strSport) === 'Soccer' &&
      /world cup/i.test(String(l.strLeague)) &&
      !/women|u-?\d|qualif|club/i.test(String(l.strLeague)),
  );
  return hit?.idLeague ?? null;
}

async function fetchSportsDb(): Promise<OverlayRecord[] | null> {
  const key = process.env.SPORTSDB_KEY || '3';
  const season = process.env.SPORTSDB_SEASON || '2026';
  const leagueId = process.env.SPORTSDB_LEAGUE_ID || (await discoverSportsDbLeague(key));
  if (!leagueId) {
    console.warn('TheSportsDB 리그 ID를 찾지 못함 → SPORTSDB_LEAGUE_ID 를 지정하세요.');
    return null;
  }
  const url = `https://www.thesportsdb.com/api/v1/json/${key}/eventsseason.php?id=${leagueId}&s=${season}`;
  const j = await getJson(url);
  if (!j) return null;
  return parseSportsDbEvents(j.events ?? []);
}

async function fetchFootballData(): Promise<OverlayRecord[] | null> {
  const key = process.env.FOOTBALL_DATA_API_KEY;
  if (!key) {
    console.warn('FOOTBALL_DATA_API_KEY 미설정 → 건너뜀.');
    return null;
  }
  const j = await getJson('https://api.football-data.org/v4/competitions/WC/matches', {
    'X-Auth-Token': key,
  });
  if (!j) return null;
  return parseFootballDataMatches(j.matches ?? []);
}

function writeOverlay(records: OverlayRecord[]): void {
  const path = resolve(root, 'public/data/results.json');
  const overlay: Overlay = existsSync(path) ? loadJson<Overlay>('public/data/results.json') : {};
  for (const r of records) {
    overlay[r.id] = {
      homeScore: r.homeScore,
      awayScore: r.awayScore,
      status: r.status,
      utcDate: r.utcDate,
    };
  }
  mkdirSync(resolve(root, 'public/data'), { recursive: true });
  writeFileSync(path, JSON.stringify(overlay, null, 2) + '\n');
}

async function main(): Promise<void> {
  const source = (process.env.SOURCE || 'thesportsdb').toLowerCase();
  if (source === 'none') {
    console.log('SOURCE=none → 스코어 연동 건너뜀(내장 일정만 사용).');
    return;
  }
  const records =
    source === 'footballdata' ? await fetchFootballData() : await fetchSportsDb();
  if (!records) {
    console.log('갱신할 결과 없음 → 기존 results.json 유지.');
    return;
  }
  writeOverlay(records);
  console.log(`결과 연동 완료(${source}): ${records.length}경기 → public/data/results.json`);
}

// 직접 실행할 때만 네트워크 호출(테스트에서 import 시 미실행).
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
