import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Dashboard, Team, TeamProbability, TeamScenario } from './types.ts';

interface DashboardState {
  data: Dashboard | null;
  error: string | null;
  loading: boolean;
}

const Ctx = createContext<DashboardState>({ data: null, error: null, loading: true });

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DashboardState>({
    data: null,
    error: null,
    loading: true,
  });

  useEffect(() => {
    const url = `${import.meta.env.BASE_URL}data/dashboard.json`;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`데이터 로드 실패 (${r.status})`);
        return r.json();
      })
      .then((data: Dashboard) => setState({ data, error: null, loading: false }))
      .catch((e: Error) => setState({ data: null, error: e.message, loading: false }));
  }, []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export function useDashboard(): DashboardState {
  return useContext(Ctx);
}

/** 코드 → Team/확률/시나리오 빠른 조회용 인덱스. */
export function useIndices(data: Dashboard | null) {
  return useMemo(() => {
    const teamByCode = new Map<string, Team>();
    const probByCode = new Map<string, TeamProbability>();
    const scenByCode = new Map<string, TeamScenario>();
    if (data) {
      for (const t of data.teams) teamByCode.set(t.code, t);
      for (const p of data.probabilities) probByCode.set(p.code, p);
      for (const s of data.scenarios) scenByCode.set(s.code, s);
    }
    return { teamByCode, probByCode, scenByCode };
  }, [data]);
}
