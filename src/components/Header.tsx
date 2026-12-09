import { BarChart3, Bell, BellRing, BookOpen, Church, Download, Layers } from 'lucide-react';
import {
  CATEGORY_META,
  type ActivePage,
  type CategoryFilter,
  type DeptId,
  type SermonCategory,
} from '../types';
import { CategorySymbol } from './CategoryBadge';

interface HeaderProps {
  activePage: ActivePage;
  onChangePage: (page: ActivePage) => void;
  categoryFilter: CategoryFilter;
  onChangeCategory: (cat: CategoryFilter) => void;
  totalSermons: number;
  deptCounts?: Record<DeptId, number>;
  categoryCounts?: Partial<Record<SermonCategory, number>>;
  unmappedYouthCount: number;
  updatedAt: string;
  isInstalled: boolean;
  notifPermission: NotificationPermission;
  onInstallClick: () => void;
  onEnableNotifications: () => void;
  onOpenRecentModal: () => void;
}

const ORDERED_CATEGORIES: SermonCategory[] = [
  'sunday_am',
  'sunday_pm',
  'dawn',
  'wednesday',
  'seasonal',
  'special',
  'youth',
  'teen',
];

export function Header({
  activePage,
  onChangePage,
  categoryFilter,
  onChangeCategory,
  totalSermons,
  deptCounts,
  categoryCounts,
  unmappedYouthCount,
  updatedAt,
  isInstalled,
  notifPermission,
  onInstallClick,
  onEnableNotifications,
  onOpenRecentModal,
}: HeaderProps) {
  const formattedDate = updatedAt
    ? new Date(updatedAt).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6 sm:py-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onChangePage('stats')}
            className="flex items-center gap-2 text-left group cursor-pointer"
          >
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm transition-transform group-hover:scale-105">
              <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-stone-900 sm:text-lg leading-tight">
                명륜교회 말씀 아카이브
              </h1>
              <p className="text-[10px] sm:text-[11px] text-stone-500">
                설교 {totalSermons.toLocaleString()}편
                {formattedDate ? ` · ${formattedDate}` : ''}
              </p>
            </div>
          </button>
        </div>

        <nav className="flex items-center gap-1 rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => onChangePage('stats')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activePage === 'stats'
                ? 'bg-white text-amber-800 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>성경별 통계</span>
          </button>
          <button
            type="button"
            onClick={() => onChangePage('bible')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activePage === 'bible'
                ? 'bg-white text-amber-800 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>성경 하이라이트</span>
          </button>
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={
              notifPermission === 'granted' ? onOpenRecentModal : onEnableNotifications
            }
            title={
              notifPermission === 'granted'
                ? '지난 주 업데이트 설교 보기'
                : '매주 설교 업데이트 알림 받기'
            }
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              notifPermission === 'granted'
                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-stone-200 bg-white text-stone-600 hover:border-amber-300 hover:text-amber-800'
            }`}
          >
            {notifPermission === 'granted' ? (
              <BellRing className="h-3.5 w-3.5 text-amber-600" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {notifPermission === 'granted' ? '알림 켜짐' : '주간 알림'}
            </span>
          </button>

          {!isInstalled && (
            <button
              type="button"
              onClick={onInstallClick}
              title="웹앱으로 설치하기"
              className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>앱 설치</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="border-t border-stone-100 bg-stone-50/90">
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2 sm:px-6 no-scrollbar">
          {/* 전체 */}
          <button
            type="button"
            onClick={() => onChangeCategory('all')}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-all shrink-0 cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-stone-900 text-white border-stone-900'
                : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
            }`}
          >
            <Layers className="h-3 w-3" />
            <span>전체</span>
            <span className={`text-[10px] tabular-nums ${categoryFilter === 'all' ? 'opacity-80' : 'text-stone-400'}`}>
              {totalSermons.toLocaleString()}
            </span>
          </button>

          {/* 본당 전체 */}
          <button
            type="button"
            onClick={() => onChangeCategory('main_all')}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-all shrink-0 cursor-pointer ${
              categoryFilter === 'main_all'
                ? 'bg-stone-700 text-white border-stone-700'
                : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
            }`}
          >
            <Church className="h-3 w-3" />
            <span>본당 전체</span>
            <span className={`text-[10px] tabular-nums ${categoryFilter === 'main_all' ? 'opacity-80' : 'text-stone-400'}`}>
              {(deptCounts?.main ?? 0).toLocaleString()}
            </span>
          </button>

          <span className="mx-0.5 h-3.5 w-px bg-stone-200 shrink-0" />

          {/* 6 Main Categories + Youth + Teen */}
          {ORDERED_CATEGORIES.map(cat => {
            const meta = CATEGORY_META[cat];
            const baseCnt = categoryCounts?.[cat] ?? 0;
            const cnt = cat === 'youth' ? baseCnt + unmappedYouthCount : baseCnt;
            const isActive = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onChangeCategory(cat)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? meta.activeTabClass
                    : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
                }`}
              >
                <CategorySymbol category={cat} className="h-3 w-3" />
                <span>{meta.label}</span>
                <span className={`text-[10px] tabular-nums ${isActive ? 'opacity-85' : 'text-stone-400'}`}>
                  {cnt.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
