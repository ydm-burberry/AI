import type { MatchStatus, ScenarioStatus } from './types.ts';

const KST = 'Asia/Seoul';

/** ISO(UTC) → "6/26(금) 03:00 KST" */
export function fmtKst(iso: string): string {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: KST,
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('month')}/${get('day')}(${get('weekday')}) ${get('hour')}:${get('minute')} KST`;
}

export function pct(x: number, digits = 1): string {
  return `${(x * 100).toFixed(digits)}%`;
}

export function isFinished(s: MatchStatus): boolean {
  return s === 'FINISHED';
}

export function isLive(s: MatchStatus): boolean {
  return s === 'IN_PLAY' || s === 'PAUSED';
}

export const STATUS_KO: Record<MatchStatus, string> = {
  SCHEDULED: '예정',
  TIMED: '예정',
  IN_PLAY: '진행중',
  PAUSED: '하프타임',
  FINISHED: '종료',
  SUSPENDED: '중단',
  POSTPONED: '연기',
  CANCELLED: '취소',
};

export const SCENARIO_STYLE: Record<
  ScenarioStatus,
  { label: string; cls: string }
> = {
  CLINCHED: { label: '진출 확정', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  CONTENDER: { label: '진출 경쟁', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  ELIMINATED: { label: '탈락', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
};

/** 진출 확률에 따른 색상(텍스트). */
export function advanceColor(p: number): string {
  if (p >= 0.85) return 'text-emerald-300';
  if (p >= 0.5) return 'text-lime-300';
  if (p >= 0.2) return 'text-amber-300';
  return 'text-rose-300';
}
