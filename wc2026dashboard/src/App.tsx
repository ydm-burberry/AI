import { Link, Route, Routes } from 'react-router-dom';
import { useDashboard } from './lib/data.tsx';
import Overview from './pages/Overview.tsx';
import TeamDetail from './pages/TeamDetail.tsx';

function Header() {
  const { data } = useDashboard();
  return (
    <header className="sticky top-0 z-10 border-b border-white/10 bg-pitch-900/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2">
          <span className="text-xl">🏆</span>
          <div className="leading-tight">
            <div className="font-bold">2026 북중미 월드컵</div>
            <div className="text-xs text-slate-400">진출 확률 · 경우의 수 대시보드</div>
          </div>
        </Link>
        {data && (
          <div className="text-right text-xs text-slate-400">
            <div>갱신 {data.meta.updatedAtKst}</div>
            <div>
              {data.meta.playedCount}/{data.meta.totalCount}경기 · {data.meta.dataSource}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export default function App() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-5">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/team/:code" element={<TeamDetail />} />
        </Routes>
      </main>
      <footer className="mx-auto max-w-5xl px-4 py-6 text-center text-xs text-slate-500">
        매일 한국시간 14:00 자동 갱신 · 확률은 몬테카를로 시뮬레이션, 경우의 수는 전수계산 ·
        조편성/일정은 2026 본선 확정값, 스코어는 football-data.org 연동
      </footer>
    </div>
  );
}
