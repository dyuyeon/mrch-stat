import { BarChart3, BookOpen, Youtube } from 'lucide-react';
import type { ActivePage } from '../types';

interface HeaderProps {
  activePage: ActivePage;
  onChangePage: (page: ActivePage) => void;
  totalSermons: number;
  updatedAt: string;
  channelUrl: string;
}

export function Header({
  activePage,
  onChangePage,
  totalSermons,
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

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onChangePage('stats')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm transition-transform group-hover:scale-105">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-stone-900 sm:text-lg leading-tight">
                명륜교회 말씀 아카이브
              </h1>
              <p className="text-[11px] text-stone-500">
                유튜브 라이브 설교 {totalSermons.toLocaleString()}편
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
    </header>
  );
}
