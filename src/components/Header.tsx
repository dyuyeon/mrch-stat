import { BarChart3, BookOpen, Youtube } from 'lucide-react';
import type { ActivePage, DeptFilter, DeptId } from '../types';

interface HeaderProps {
  activePage: ActivePage;
  onChangePage: (page: ActivePage) => void;
  deptFilter: DeptFilter;
  onChangeDept: (dept: DeptFilter) => void;
  totalSermons: number;
  deptCounts?: Record<DeptId, number>;
  updatedAt: string;
  channelUrl: string;
}

export function Header({
  activePage,
  onChangePage,
  deptFilter,
  onChangeDept,
  totalSermons,
  deptCounts,
  updatedAt,
  channelUrl,
}: HeaderProps) {
  const formattedDate = updatedAt
    ? new Date(updatedAt).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  const deptTabs: { id: DeptFilter; label: string; count: number; activeClass: string }[] = [
    {
      id: 'all',
      label: '전체',
      count: totalSermons,
      activeClass: 'bg-amber-600 text-white border-amber-600',
    },
    {
      id: 'main',
      label: '본당',
      count: deptCounts?.main ?? totalSermons,
      activeClass: 'bg-stone-800 text-white border-stone-800',
    },
    {
      id: 'youth',
      label: '청년부',
      count: deptCounts?.youth ?? 0,
      activeClass: 'bg-indigo-600 text-white border-indigo-600',
    },
    {
      id: 'teen',
      label: '중고등부',
      count: deptCounts?.teen ?? 0,
      activeClass: 'bg-emerald-600 text-white border-emerald-600',
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onChangePage('stats')}
            className="flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm transition-transform group-hover:scale-105">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-stone-900 sm:text-lg leading-tight">
                명륜교회 말씀 아카이브
              </h1>
              <p className="text-[11px] text-stone-500">
                유튜브 설교 {totalSermons.toLocaleString()}편
                {formattedDate ? ` · ${formattedDate} 기준` : ''}
              </p>
            </div>
          </button>
        </div>

        <nav className="flex items-center gap-1.5 rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => onChangePage('stats')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all cursor-pointer ${
              activePage === 'stats'
                ? 'bg-white text-amber-800 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>성경별 통계</span>
          </button>
          <button
            type="button"
            onClick={() => onChangePage('bible')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all cursor-pointer ${
              activePage === 'bible'
                ? 'bg-white text-amber-800 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>성경 하이라이트</span>
          </button>
        </nav>

        <a
          href={channelUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 md:inline-flex"
        >
          <Youtube className="h-4 w-4 text-red-600" />
          <span>명륜교회 유튜브</span>
        </a>
      </div>

      {/* Department Filter Bar */}
      <div className="border-t border-stone-100 bg-stone-50/80">
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2 sm:px-6">
          <span className="mr-1 text-[11px] font-semibold text-stone-400 shrink-0">
            부서 필터
          </span>
          {deptTabs.map(tab => {
            const isActive = deptFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeDept(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? tab.activeClass
                    : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    isActive ? 'opacity-85' : 'text-stone-400'
                  }`}
                >
                  {tab.count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
