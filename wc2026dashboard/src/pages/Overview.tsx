import { useMemo } from 'react';
import { useDashboard, useIndices } from '../lib/data.tsx';
import { GROUP_LETTERS } from '../../engine/types.ts';
import type { Match } from '../lib/types.ts';
import GroupCard from '../components/GroupCard.tsx';
import ThirdPlaceTable from '../components/ThirdPlaceTable.tsx';

export default function Overview() {
  const { data, loading, error } = useDashboard();
  const { teamByCode, probByCode } = useIndices(data);

  const matchesByGroup = useMemo(() => {
    const map = new Map<string, Match[]>();
    if (data) {
      for (const g of GROUP_LETTERS) map.set(g, []);
      for (const m of data.matches) map.get(m.group)?.push(m);
    }
    return map;
  }, [data]);

  if (loading) return <p className="text-slate-400">데이터를 불러오는 중…</p>;
  if (error || !data)
    return (
      <div className="card p-4 text-rose-300">
        데이터 로드 오류: {error ?? '알 수 없음'}
      </div>
    );

  const qualified = new Set(data.thirdPlaceQualified);

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="mb-1 text-2xl font-bold">조별리그 현황</h1>
        <p className="text-sm text-slate-400">
          국가를 클릭하면 경기 결과·승점·예정 경기와 32강 진출 확률, 모든 경우의 수를 볼 수 있습니다.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {GROUP_LETTERS.map((g) => (
          <GroupCard
            key={g}
            group={g}
            rows={data.standings[g] ?? []}
            matches={matchesByGroup.get(g) ?? []}
            teamByCode={teamByCode}
            probByCode={probByCode}
          />
        ))}
      </div>

      <section className="card p-4">
        <h2 className="mb-2 text-lg font-bold">조 3위 경쟁 (와일드카드)</h2>
        <ThirdPlaceTable
          rows={data.thirdPlace}
          qualified={qualified}
          teamByCode={teamByCode}
        />
      </section>
    </div>
  );
}
