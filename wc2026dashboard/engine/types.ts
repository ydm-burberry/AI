// 엔진과 프론트엔드가 공유하는 타입 정의.

export type GroupLetter =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
  | 'G' | 'H' | 'I' | 'J' | 'K' | 'L';

export const GROUP_LETTERS: GroupLetter[] = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L',
];

export interface Team {
  code: string;
  group: GroupLetter;
  pot: 1 | 2 | 3 | 4;
  nameKo: string;
  nameEn: string;
  flag: string;
  /** FIFA 랭킹 기반 전력 추정치(시뮬레이션 입력값). */
  rating: number;
  /** 개최국(미국/캐나다/멕시코) 여부. */
  host?: boolean;
}

export type MatchStatus =
  | 'SCHEDULED'
  | 'TIMED'
  | 'IN_PLAY'
  | 'PAUSED'
  | 'FINISHED'
  | 'SUSPENDED'
  | 'POSTPONED'
  | 'CANCELLED';

export interface Match {
  id: string;
  group: GroupLetter;
  /** 조별리그 라운드 1~3. */
  matchday: 1 | 2 | 3;
  homeCode: string;
  awayCode: string;
  /** 킥오프 UTC ISO 문자열. */
  utcDate: string;
  status: MatchStatus;
  /** 종료/진행 경기의 스코어. 미진행이면 null. */
  homeScore: number | null;
  awayScore: number | null;
}

/** 한 팀의 조별 순위표 한 행. */
export interface StandingRow {
  code: string;
  group: GroupLetter;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  /** 조 내 순위 1~4 (확정된 결과 기준). */
  rank: number;
}

export interface GroupStanding {
  group: GroupLetter;
  rows: StandingRow[];
}

/** 진출 확률(몬테카를로). 모든 값은 0~1. */
export interface TeamProbability {
  code: string;
  group: GroupLetter;
  /** 32강 진출 확률(1·2위 또는 와일드카드 3위). */
  advance: number;
  winGroup: number;
  runnerUp: number;
  /** 3위로 와일드카드 진출할 확률. */
  thirdAdvance: number;
  eliminated: number;
  expectedPoints: number;
  /** 조 내 기대 최종 순위(1~4). */
  expectedRank: number;
}

export type ScenarioStatus = 'CLINCHED' | 'ELIMINATED' | 'CONTENDER';

/** 해당 팀의 "자기 잔여경기" 결과 한 조합. (타 경기는 전수 변동시킨 뒤 범위로 요약) */
export interface ScenarioCombo {
  /** 자기 잔여경기별 팀 관점 결과: matchId -> 'W'(승) | 'D'(무) | 'L'(패). */
  outcomes: Record<string, 'W' | 'D' | 'L'>;
  /** 상대 라벨(표시용): matchId -> "vs 🇰🇷 대한민국". */
  labels: Record<string, string>;
  /** 타 경기를 모두 변동시켰을 때 이 팀의 조 내 순위 범위. */
  rankBest: number;
  rankWorst: number;
  /** 이 조합에서 타 경기 결과와 무관하게 1·2위 직행이 보장되는가. */
  top2Guaranteed: boolean;
  /** 이 조합에서 1·2위 직행이 가능은 한가(타 경기 결과에 따라). */
  top2Possible: boolean;
}

export interface TeamScenario {
  code: string;
  group: GroupLetter;
  status: ScenarioStatus;
  /** 한국어 요약(예: "다음 경기 승리 시 16강 진출 확정"). */
  summaryKo: string;
  /** 진출에 필요한 조건들(룰 기반 문구). */
  requiredConditionsKo: string[];
  /** 남은 자기 조 경기 수. */
  remainingMatches: number;
  /** 1·2위 직행이 가능한 조합 비율(전수계산, 균등 가정). */
  top2Ratio: number;
  /** 대표 시나리오 표(너무 많으면 요약). */
  combos: ScenarioCombo[];
}

export interface ComputeMeta {
  updatedAtUtc: string;
  updatedAtKst: string;
  simulations: number;
  dataSource: string;
  playedCount: number;
  totalCount: number;
}

/** 프론트엔드가 fetch 하는 단일 산출물. */
export interface Dashboard {
  meta: ComputeMeta;
  teams: Team[];
  groups: Record<string, string[]>;
  matches: Match[];
  standings: Record<string, StandingRow[]>;
  /** 12개 조 3위 교차 순위(상위 8팀이 와일드카드 진출권). */
  thirdPlace: StandingRow[];
  thirdPlaceQualified: string[];
  probabilities: TeamProbability[];
  scenarios: TeamScenario[];
}
