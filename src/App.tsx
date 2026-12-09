import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { StatsPage } from './components/StatsPage';
import { BiblePage } from './components/BiblePage';
import {
  InstallGuideModal,
  RecentSermonsModal,
  WeeklyUpdateBanner,
} from './components/UpdateBannerModal';
import { useArchiveData } from './hooks/useArchiveData';
import { usePwaAndUpdates } from './hooks/usePwaAndUpdates';
import type { ActivePage, CategoryFilter, RouteState } from './types';

function parseHash(): RouteState {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  const page: ActivePage = parts[0] === 'bible' ? 'bible' : 'stats';
  const bookId = parts[1]
    ? Math.max(1, Math.min(66, Number(parts[1]) || 1))
    : page === 'bible'
      ? 1
      : null;
  const chapter = parts[2] ? Math.max(1, Number(parts[2]) || 1) : null;
  const highlightVerse = parts[3] ? Math.max(1, Number(parts[3]) || 1) : null;
  return { page, bookId, chapter, highlightVerse };
}

function writeHash(state: RouteState) {
  let hash = `#/${state.page}`;
  if (state.bookId !== null) {
    hash += `/${state.bookId}`;
    if (state.chapter !== null) {
      hash += `/${state.chapter}`;
      if (state.highlightVerse !== null) {
        hash += `/${state.highlightVerse}`;
      }
    }
  }
  if (window.location.hash !== hash) {
    window.history.replaceState(null, '', hash);
  }
}

export function App() {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const { bibleIndex, sermonsData, aggregates, loading, error } = useArchiveData(categoryFilter);
  const pwa = usePwaAndUpdates(sermonsData);
  const [route, setRoute] = useState<RouteState>(() => {
    if (window.location.hash) return parseHash();
    return { page: 'stats', bookId: 1, chapter: null, highlightVerse: null };
  });

  useEffect(() => {
    function onHashChange() {
      setRoute(parseHash());
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function updateRoute(next: RouteState) {
    setRoute(next);
    writeHash(next);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-stone-50 text-stone-500">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-stone-300 border-t-amber-600" />
        <p className="text-sm font-medium">명륜교회 말씀 데이터를 불러오는 중...</p>
      </div>
    );
  }

  if (error || !bibleIndex || !sermonsData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-stone-50 px-4 text-center">
        <p className="text-base font-bold text-stone-800">데이터를 불러오지 못했습니다</p>
        <p className="text-sm text-stone-500">{error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900">
      <Header
        activePage={route.page}
        onChangePage={page => {
          updateRoute({
            page,
            bookId: page === 'bible' ? (route.bookId ?? 1) : route.bookId,
            chapter: page === 'bible' ? (route.chapter ?? 1) : route.chapter,
            highlightVerse: null,
          });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        categoryFilter={categoryFilter}
        onChangeCategory={setCategoryFilter}
        totalSermons={sermonsData.parsedCount}
        deptCounts={sermonsData.deptCounts}
        categoryCounts={sermonsData.categoryCounts}
        unmappedYouthCount={sermonsData.unmappedYouth?.length ?? 0}
        updatedAt={sermonsData.updatedAt}
        isInstalled={pwa.isInstalled}
        notifPermission={pwa.notifPermission}
        onInstallClick={pwa.handleInstallClick}
        onEnableNotifications={pwa.handleEnableNotifications}
        onOpenRecentModal={pwa.openRecentModal}
      />

      <WeeklyUpdateBanner
        visible={pwa.showUpdateBanner}
        recentCount={pwa.recentWeekSermons.length}
        onOpenRecent={pwa.openRecentModal}
        onDismiss={pwa.dismissUpdateBanner}
      />

      <div className="flex-1">
        {route.page === 'stats' ? (
          <StatsPage
            bibleIndex={bibleIndex}
            byBook={aggregates.byBook}
            allFilteredSermons={aggregates.filteredSermons}
            totalSermons={aggregates.filteredTotalSermons}
            coveredBooks={aggregates.coveredBooks}
            coveredVerses={aggregates.coveredVerses}
            preacherCount={aggregates.preacherCount}
            maxBookSermons={aggregates.maxBookSermons}
            selectedBookId={route.bookId}
            selectedChapter={route.chapter}
            categoryFilter={categoryFilter}
            unmappedYouth={sermonsData.unmappedYouth ?? []}
            onSelectBook={bookId =>
              updateRoute({ page: 'stats', bookId, chapter: null, highlightVerse: null })
            }
            onSelectChapter={chapter =>
              updateRoute({ page: 'stats', bookId: route.bookId, chapter, highlightVerse: null })
            }
            onOpenInBible={(bookId, chapter, verse) => {
              updateRoute({
                page: 'bible',
                bookId,
                chapter,
                highlightVerse: verse ?? null,
              });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : (
          <BiblePage
            bibleIndex={bibleIndex}
            byBook={aggregates.byBook}
            bookId={route.bookId ?? 1}
            chapter={route.chapter ?? 1}
            targetVerse={route.highlightVerse}
            onChangeLocation={(bookId, chapter) =>
              updateRoute({ page: 'bible', bookId, chapter, highlightVerse: null })
            }
            onOpenStats={(bookId, chapter) => {
              updateRoute({ page: 'stats', bookId, chapter, highlightVerse: null });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </div>

      <footer className="mt-12 border-t border-stone-200/80 bg-white py-6 text-center text-xs text-stone-500">
        <p className="font-medium text-stone-700">
          명륜교회 말씀 아카이브 · 성경 본문: 개역한글판 (1961, 저작권 만료)
        </p>
        <p className="mt-1 text-stone-400">
          명륜교회 본당 · 청년부 · 중고등부 유튜브 채널의 라이브 및 일반 설교 영상을 기준으로 자동 분류됩니다.
        </p>
      </footer>

      <RecentSermonsModal
        open={pwa.showRecentModal}
        sermons={pwa.recentWeekSermons}
        onClose={() => pwa.setShowRecentModal(false)}
        onOpenInBible={(bookId, chapter, verse) => {
          updateRoute({
            page: 'bible',
            bookId,
            chapter,
            highlightVerse: verse ?? null,
          });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <InstallGuideModal
        open={pwa.showInstallGuide}
        onClose={() => pwa.setShowInstallGuide(false)}
      />
    </div>
  );
}

export default App;
