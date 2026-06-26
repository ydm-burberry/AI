import type { Team } from './types.ts';

// ── 튜닝 가능한 모델 파라미터 ───────────────────────────────
/** 개최국(미국/캐나다/멕시코)에 부여하는 Elo 보너스. */
export const HOST_BONUS = 35;
/** 한 경기 평균 총 득점(월드컵 대략치). */
export const BASE_TOTAL_GOALS = 2.6;
/** Elo 400 차이당 기대 득점차(supremacy). */
export const SUPREMACY_PER_400 = 2.0;
/** 기대 득점차 상한(블로우아웃 억제). */
export const MAX_SUPREMACY = 3.0;
/** 팀별 기대 득점 하한. */
export const MIN_LAMBDA = 0.2;
// ───────────────────────────────────────────────────────────

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

function effectiveRating(t: Team): number {
  return t.rating + (t.host ? HOST_BONUS : 0);
}

/** 두 팀의 기대 득점(λ_home, λ_away)을 Poisson 평균으로 계산. */
export function expectedGoals(home: Team, away: Team): [number, number] {
  const diff = effectiveRating(home) - effectiveRating(away);
  const supremacy = clamp(
    (SUPREMACY_PER_400 * diff) / 400,
    -MAX_SUPREMACY,
    MAX_SUPREMACY,
  );
  const lamHome = Math.max(MIN_LAMBDA, BASE_TOTAL_GOALS / 2 + supremacy / 2);
  const lamAway = Math.max(MIN_LAMBDA, BASE_TOTAL_GOALS / 2 - supremacy / 2);
  return [lamHome, lamAway];
}

/** Knuth 알고리즘 기반 Poisson 샘플러(rng는 0~1 균등난수). */
export function samplePoisson(lambda: number, rng: () => number): number {
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > L);
  return k - 1;
}

/** 한 경기의 스코어를 시뮬레이션. */
export function simulateScore(
  home: Team,
  away: Team,
  rng: () => number,
): [number, number] {
  const [lh, la] = expectedGoals(home, away);
  return [samplePoisson(lh, rng), samplePoisson(la, rng)];
}

/**
 * 승/무/패 확률(표시용). Poisson 곱을 0~maxGoals까지 적분해 근사.
 */
export function outcomeProbabilities(
  home: Team,
  away: Team,
  maxGoals = 10,
): { home: number; draw: number; away: number } {
  const [lh, la] = expectedGoals(home, away);
  const pmf = (lam: number, k: number) =>
    (Math.exp(-lam) * Math.pow(lam, k)) / factorial(k);
  let pH = 0;
  let pD = 0;
  let pA = 0;
  for (let i = 0; i <= maxGoals; i++) {
    for (let j = 0; j <= maxGoals; j++) {
      const p = pmf(lh, i) * pmf(la, j);
      if (i > j) pH += p;
      else if (i === j) pD += p;
      else pA += p;
    }
  }
  const total = pH + pD + pA;
  return { home: pH / total, draw: pD / total, away: pA / total };
}

const FACT_CACHE = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800];
function factorial(n: number): number {
  if (n < FACT_CACHE.length) return FACT_CACHE[n];
  let f = FACT_CACHE[FACT_CACHE.length - 1];
  for (let i = FACT_CACHE.length; i <= n; i++) f *= i;
  return f;
}

/** 재현 가능한 PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
