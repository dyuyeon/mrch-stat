import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BarChart3,
  BookOpen,
  Calendar,
  ExternalLink,
  LayoutGrid,
  List,
  Play,
  Search,
  User,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  type BibleBookMeta,
  type BibleIndex,
  type CategoryFilter,
  type Sermon,
  type SermonCategory,
  type UnmappedVideo,
} from '../types';
import type { BookAggregate } from '../hooks/useArchiveData';
import { ChapterChart } from './ChapterChart';
import { CategoryIconBox, CategoryPill } from './CategoryBadge';
import { StatDetailModal, type StatModalType } from './StatDetailModal';

type SortOrder = 'date_desc' | 'date_asc' | 'scripture';

interface StatsPageProps {
  bibleIndex: BibleIndex;
  byBook: Map<number, BookAggregate>;
  allFilteredSermons: Sermon[];
  totalSermons: number;
  coveredBooks: number;
  coveredVerses: number;
  preacherCount: number;
  maxBookSermons: number;
  selectedBookId: number | null;
  selectedChapter: number | null;
  categoryFilter: CategoryFilter;
  unmappedYouth: UnmappedVideo[];
  onSelectBook: (bookId: number | null) => void;
  onSelectChapter: (chapter: number | null) => void;
  onOpenInBible: (bookId: number, chapter: number, verse?: number) => void;
}

const PAGE_SIZE = 24;

function getSortRef(sermon: Sermon, selectedBookId: number | null) {
  if (selectedBookId !== null) {
    const match = sermon.refs.find(r => r.bookId === selectedBookId);
    if (match) return match;
  }
  return sermon.refs[0] ?? { bookId: 999, chapter: 999, startVerse: 999, endVerse: 999 };
}

export function StatsPage({
  bibleIndex,
  byBook,
  allFilteredSermons,
  totalSermons,
  coveredBooks,
  coveredVerses,
  preacherCount,
  maxBookSermons,
  selectedBookId,
  selectedChapter,
  categoryFilter,
  unmappedYouth,
  onSelectBook,
  onSelectChapter,
  onOpenInBible,
}: StatsPageProps) {
  const [booksDisplayMode, setBooksDisplayMode] = useState<'buttons' | 'chart'>('buttons');
  const [hoveredBookId, setHoveredBookId] = useState<number | null>(null);
  const [statModal, setStatModal] = useState<StatModalType>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [preacherFilter, setPreacherFilter] = useState('ALL');
  const [sortOrder, setSortOrder] = useState<SortOrder>('date_desc');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [unmappedVisibleCount, setUnmappedVisibleCount] = useState(20);
  const [viewMode, setViewMode] = useState<'compact' | 'card'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'compact' : 'card'
  );
  const userToggledViewRef = useRef(false);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onResize() {
      if (!userToggledViewRef.current) {
        setViewMode(window.innerWidth < 640 ? 'compact' : 'card');
      }
    }
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const otBooks = useMemo(
    () => bibleIndex.books.filter(b => b.testament === 'OT'),
    [bibleIndex.books]
  );
  const ntBooks = useMemo(
    () => bibleIndex.books.filter(b => b.testament === 'NT'),
    [bibleIndex.books]
  );

  const selectedBook: BibleBookMeta | null = useMemo(
    () =>
      selectedBookId !== null
        ? (bibleIndex.books.find(b => b.id === selectedBookId) ?? null)
        : null,
    [bibleIndex.books, selectedBookId]
  );

  const bookAgg = selectedBook ? byBook.get(selectedBook.id) : undefined;

  const baseSermonsForScope = useMemo(() => {
    if (!selectedBook) return allFilteredSermons;
    if (selectedChapter !== null) {
      return bookAgg?.chapterSermons.get(selectedChapter) ?? [];
    }
    return bookAgg?.sermons ?? [];
  }, [selectedBook, selectedChapter, bookAgg, allFilteredSermons]);

  const preachersInScope = useMemo(() => {
    const scope = selectedBook ? (bookAgg?.sermons ?? []) : allFilteredSermons;
    const counts = new Map<string, number>();
    for (const s of scope) {
      counts.set(s.preacher, (counts.get(s.preacher) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [selectedBook, bookAgg, allFilteredSermons]);

  const filteredSermons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = baseSermonsForScope.filter(s => {
      if (preacherFilter !== 'ALL' && s.preacher !== preacherFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.passage.toLowerCase().includes(q) ||
        s.preacher.toLowerCase().includes(q) ||
        s.date.includes(q)
      );
    });

    const sorted = [...list];
    if (sortOrder === 'date_desc') {
      sorted.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    } else if (sortOrder === 'date_asc') {
      sorted.sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'));
    } else if (sortOrder === 'scripture') {
      sorted.sort((a, b) => {
        const ra = getSortRef(a, selectedBookId);
        const rb = getSortRef(b, selectedBookId);
        if (ra.bookId !== rb.bookId) return ra.bookId - rb.bookId;
        if (ra.chapter !== rb.chapter) return ra.chapter - rb.chapter;
        if (ra.startVerse !== rb.startVerse) return ra.startVerse - rb.startVerse;
        if (ra.endVerse !== rb.endVerse) return ra.endVerse - rb.endVerse;
        return (b.date || '').localeCompare(a.date || '');
      });
    }
    return sorted;
  }, [baseSermonsForScope, searchQuery, preacherFilter, sortOrder, selectedBookId]);

  function handleBookClick(bookId: number) {
    const nextBookId = selectedBookId === bookId ? null : bookId;
    onSelectBook(nextBookId);
    setSearchQuery('');
    setPreacherFilter('ALL');
    setVisibleCount(PAGE_SIZE);
    if (nextBookId !== null) {
      setTimeout(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
    }
  }

  function getBookTileHeatClass(count: number) {
    if (count === 0) {
      return 'border-stone-200/80 bg-stone-50/70 text-stone-400 hover:border-stone-300 hover:bg-stone-100';
    }
    const ratio = count / maxBookSermons;
    if (ratio >= 0.55) {
      return 'border-amber-400 bg-amber-200/85 text-amber-950 hover:bg-amber-200';
    }
    if (ratio >= 0.25) {
      return 'border-amber-300 bg-amber-100/90 text-amber-950 hover:bg-amber-200/70';
    }
    if (ratio >= 0.08) {
      return 'border-amber-200 bg-amber-50 text-stone-800 hover:bg-amber-100/80';
    }
    return 'border-stone-200 bg-white text-stone-700 hover:border-amber-300 hover:bg-amber-50/50';
  }

  function getBookBarColor(count: number) {
    if (count === 0) return 'bg-stone-200/80';
    const ratio = count / maxBookSermons;
    if (ratio >= 0.55) return 'bg-amber-500/90';
    if (ratio >= 0.25) return 'bg-amber-400/90';
    if (ratio >= 0.08) return 'bg-amber-300/90';
    return 'bg-amber-200/90';
  }

  const verseCoveragePct = ((coveredVerses / bibleIndex.totalVerses) * 100).toFixed(1);
  const unit = selectedBook?.id === 19 ? '편' : '장';
  const activeBookInfo =
    hoveredBookId !== null
      ? bibleIndex.books.find(b => b.id === hoveredBookId)
      : selectedBook;
  const activeBookCount = activeBookInfo
    ? (byBook.get(activeBookInfo.id)?.sermons.length ?? 0)
    : null;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Overview Summary Strip (Clickable for Detailed Popups) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatModal('sermons')}
          className="group rounded-2xl border border-stone-200/80 bg-white p-4 text-left shadow-xs transition-all hover:border-amber-300 hover:shadow-md cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500">분류된 설교 영상</p>
            <span className="text-[10px] font-semibold text-amber-600 opacity-70 group-hover:opacity-100">
              비율 보기 ↗
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
            {totalSermons.toLocaleString()}
            <span className="ml-1 text-sm font-normal text-stone-500">편</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatModal('books')}
          className="group rounded-2xl border border-stone-200/80 bg-white p-4 text-left shadow-xs transition-all hover:border-amber-300 hover:shadow-md cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500">다룬 성경 권수</p>
            <span className="text-[10px] font-semibold text-amber-600 opacity-70 group-hover:opacity-100">
              현황 보기 ↗
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold tracking-tight text-amber-700 tabular-nums">
            {coveredBooks}
            <span className="ml-1 text-sm font-normal text-stone-500">/ 66권</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatModal('verses')}
          className="group rounded-2xl border border-stone-200/80 bg-white p-4 text-left shadow-xs transition-all hover:border-amber-300 hover:shadow-md cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500">설교된 성경 구절</p>
            <span className="text-[10px] font-semibold text-amber-600 opacity-70 group-hover:opacity-100">
              통독표 보기 ↗
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
            {coveredVerses.toLocaleString()}
            <span className="ml-1 text-sm font-normal text-stone-500">절 ({verseCoveragePct}%)</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatModal('preachers')}
          className="group rounded-2xl border border-stone-200/80 bg-white p-4 text-left shadow-xs transition-all hover:border-amber-300 hover:shadow-md cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-500">설교자</p>
            <span className="text-[10px] font-semibold text-amber-600 opacity-70 group-hover:opacity-100">
              목록 보기 ↗
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
            {preacherCount}
            <span className="ml-1 text-sm font-normal text-stone-500">명</span>
          </p>
        </button>
      </section>

      {/* 66 Books Selector: Buttons View or Chart View */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              성경 66권 (창세기 ~ 요한계시록)
            </h2>
            <p className="text-xs text-stone-500">
              성경을 누르면 장별 빈도와 설교 목록이 표시되며, 다시 누르면 선택이 해제되어 전체 설교 목록을 볼 수 있습니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeBookInfo && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                {activeBookInfo.name}: {activeBookCount}편
              </span>
            )}
            {selectedBook && (
              <button
                type="button"
                onClick={() => {
                  onSelectBook(null);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-200 cursor-pointer"
              >
                전체 성경 보기
              </button>
            )}
            <div className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-100 p-0.5">
              <button
                type="button"
                onClick={() => setBooksDisplayMode('buttons')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  booksDisplayMode === 'buttons'
                    ? 'bg-white text-amber-800 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>버튼</span>
              </button>
              <button
                type="button"
                onClick={() => setBooksDisplayMode('chart')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  booksDisplayMode === 'chart'
                    ? 'bg-white text-amber-800 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>그래프</span>
              </button>
            </div>
          </div>
        </div>

        {booksDisplayMode === 'buttons' ? (
          <>
            {/* Old Testament */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-700">
                  구약 성경 · 39권
                </span>
                <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                  <span>적음</span>
                  <span className="h-3 w-3 rounded-xs border border-stone-200 bg-stone-50" />
                  <span className="h-3 w-3 rounded-xs border border-amber-200 bg-amber-50" />
                  <span className="h-3 w-3 rounded-xs border border-amber-300 bg-amber-100" />
                  <span className="h-3 w-3 rounded-xs border border-amber-400 bg-amber-200" />
                  <span>많음</span>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10 md:grid-cols-13 p-0.5">
                {otBooks.map(book => {
                  const count = byBook.get(book.id)?.sermons.length ?? 0;
                  const isSelected = book.id === selectedBookId;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => handleBookClick(book.id)}
                      onMouseEnter={() => setHoveredBookId(book.id)}
                      onMouseLeave={() => setHoveredBookId(null)}
                      title={`${book.name} (${count}편)`}
                      className={`flex flex-col items-center justify-center rounded-lg border py-1.5 px-1 text-center transition-all cursor-pointer ${getBookTileHeatClass(
                        count
                      )} ${
                        isSelected
                          ? 'border-amber-600 ring-2 ring-amber-600 ring-offset-1 font-bold'
                          : ''
                      }`}
                    >
                      <span className="text-xs font-semibold leading-tight">
                        {book.short}
                      </span>
                      <span
                        className={`text-[10px] tabular-nums ${
                          count > 0 ? 'text-amber-800/80 font-medium' : 'text-stone-400'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* New Testament */}
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="rounded-md bg-amber-100/80 px-2 py-0.5 text-xs font-bold text-amber-900">
                  신약 성경 · 27권
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10 md:grid-cols-13 p-0.5">
                {ntBooks.map(book => {
                  const count = byBook.get(book.id)?.sermons.length ?? 0;
                  const isSelected = book.id === selectedBookId;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => handleBookClick(book.id)}
                      onMouseEnter={() => setHoveredBookId(book.id)}
                      onMouseLeave={() => setHoveredBookId(null)}
                      title={`${book.name} (${count}편)`}
                      className={`flex flex-col items-center justify-center rounded-lg border py-1.5 px-1 text-center transition-all cursor-pointer ${getBookTileHeatClass(
                        count
                      )} ${
                        isSelected
                          ? 'border-amber-600 ring-2 ring-amber-600 ring-offset-1 font-bold'
                          : ''
                      }`}
                    >
                      <span className="text-xs font-semibold leading-tight">
                        {book.short}
                      </span>
                      <span
                        className={`text-[10px] tabular-nums ${
                          count > 0 ? 'text-amber-800/80 font-medium' : 'text-stone-400'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          /* 66 Books Vertical-Axis Horizontal Bar Chart (fixed 2-char label alignment) */
          <div className="max-h-[420px] space-y-1 overflow-y-auto px-1.5 py-1">
            {bibleIndex.books.map(book => {
              const count = byBook.get(book.id)?.sermons.length ?? 0;
              const pct =
                count === 0 ? 0 : Math.max(2, Math.round((count / maxBookSermons) * 100));
              const isSelected = book.id === selectedBookId;

              return (
                <div key={book.id}>
                  {book.id === 40 && (
                    <div className="my-2 flex items-center gap-2 text-[10px] font-bold text-amber-800">
                      <span className="h-px flex-1 bg-amber-200/80" />
                      <span>신약 성경 (27권)</span>
                      <span className="h-px flex-1 bg-amber-200/80" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => handleBookClick(book.id)}
                    onMouseEnter={() => setHoveredBookId(book.id)}
                    onMouseLeave={() => setHoveredBookId(null)}
                    className={`group flex w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left transition-all cursor-pointer hover:bg-stone-50 ${
                      isSelected ? 'ring-2 ring-amber-600 bg-amber-50/40' : ''
                    }`}
                    title={`${book.name}: ${count}편`}
                  >
                    <span
                      className={`w-9 shrink-0 text-right text-xs ${
                        isSelected
                          ? 'font-bold text-amber-800'
                          : book.testament === 'NT'
                            ? 'font-medium text-amber-900/80'
                            : 'font-medium text-stone-700'
                      }`}
                    >
                      {book.short}
                    </span>

                    <div className="h-4 min-w-0 flex-1 overflow-hidden rounded-sm bg-stone-100/80">
                      {count > 0 ? (
                        <div
                          className={`h-full rounded-sm transition-all duration-150 ${getBookBarColor(
                            count
                          )} group-hover:brightness-95`}
                          style={{ width: `${pct}%` }}
                        />
                      ) : (
                        <div className="h-full w-[2px] bg-stone-200" />
                      )}
                    </div>

                    <span
                      className={`w-9 shrink-0 text-right text-[11px] tabular-nums ${
                        isSelected
                          ? 'font-bold text-amber-800'
                          : count > 0
                            ? 'font-semibold text-stone-600'
                            : 'text-stone-300'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Book Detail OR All Books Section */}
      <div ref={detailRef} className="scroll-mt-24 space-y-5">
        {selectedBook ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-2xl font-bold tracking-tight text-stone-900">
                  {selectedBook.name}
                </h2>
                <span className="text-sm font-medium text-amber-700">
                  총 {(bookAgg?.sermons.length ?? 0).toLocaleString()}편의 설교
                </span>
              </div>

              <button
                type="button"
                onClick={() => onOpenInBible(selectedBook.id, selectedChapter ?? 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-amber-700 cursor-pointer"
              >
                <BookOpen className="h-4 w-4" />
                <span>
                  {selectedBook.name} {selectedChapter ? `${selectedChapter}${unit}` : '1' + unit} 성경 하이라이트 보기
                </span>
              </button>
            </div>

            {/* Chapter Frequency Bar Chart / Buttons */}
            <ChapterChart
              book={selectedBook}
              chapterSermons={bookAgg?.chapterSermons ?? new Map()}
              selectedChapter={selectedChapter}
              onSelectChapter={ch => {
                onSelectChapter(ch);
                setVisibleCount(PAGE_SIZE);
              }}
            />
          </>
        ) : null}

        {/* Sermon List Panel */}
        <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-stone-900">
                {selectedBook
                  ? `${selectedBook.name} ${selectedChapter !== null ? `${selectedChapter}${unit}` : '전체'} 설교 목록`
                  : '전체 성경 설교 목록'}
              </h3>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600 tabular-nums">
                {filteredSermons.length.toLocaleString()}편
              </span>
              {selectedBook && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectBook(null);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700 hover:bg-stone-200 cursor-pointer"
                >
                  {selectedBook.name} 해제
                  <X className="h-3 w-3" />
                </button>
              )}
              {selectedChapter !== null && selectedBook && (
                <button
                  type="button"
                  onClick={() => onSelectChapter(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900 hover:bg-amber-200 cursor-pointer"
                >
                  {selectedChapter}{unit} 필터
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => {
                    setSearchQuery(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="제목·본문·설교자 검색"
                  className="w-44 rounded-lg border border-stone-200 bg-stone-50 py-1.5 pl-8 pr-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:outline-none sm:w-52"
                />
              </div>

              {preachersInScope.length > 1 && (
                <select
                  value={preacherFilter}
                  onChange={e => {
                    setPreacherFilter(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs text-stone-700 focus:border-amber-500 focus:bg-white focus:outline-none"
                >
                  <option value="ALL">전체 설교자</option>
                  {preachersInScope.map(([p, cnt]) => (
                    <option key={p} value={p}>
                      {p} ({cnt})
                    </option>
                  ))}
                </select>
              )}

              {/* Sort Order Selector */}
              <div className="relative inline-flex items-center">
                <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3 w-3 text-stone-400" />
                <select
                  value={sortOrder}
                  onChange={e => {
                    setSortOrder(e.target.value as SortOrder);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-label="정렬 기준"
                  className="rounded-lg border border-stone-200 bg-stone-50 py-1.5 pl-7 pr-2.5 text-xs font-medium text-stone-700 focus:border-amber-500 focus:bg-white focus:outline-none"
                >
                  <option value="date_desc">최신순</option>
                  <option value="date_asc">오래된순</option>
                  <option value="scripture">성경본문순</option>
                </select>
              </div>

              {/* View Mode Toggle: Compact (Mobile-friendly) vs Card */}
              <div className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-100 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    userToggledViewRef.current = true;
                    setViewMode('compact');
                  }}
                  title="컴팩트 리스트 (썸네일 생략)"
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    viewMode === 'compact'
                      ? 'bg-white text-amber-800 shadow-xs'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">리스트</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    userToggledViewRef.current = true;
                    setViewMode('card');
                  }}
                  title="썸네일 카드 보기"
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    viewMode === 'card'
                      ? 'bg-white text-amber-800 shadow-xs'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">카드</span>
                </button>
              </div>
            </div>
          </div>

          {filteredSermons.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 py-12 text-center">
              <p className="text-sm font-medium text-stone-500">
                해당 조건의 설교 영상이 아직 없습니다.
              </p>
              {selectedChapter !== null && selectedBook && (
                <button
                  type="button"
                  onClick={() => onSelectChapter(null)}
                  className="mt-2 text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                >
                  {selectedBook.name} 전체 설교 보기
                </button>
              )}
            </div>
          ) : viewMode === 'compact' ? (
            <>
              <div className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200/80 bg-white">
                {filteredSermons.slice(0, visibleCount).map(sermon => {
                  const firstRef = getSortRef(sermon, selectedBookId);
                  const cat: SermonCategory =
                    sermon.category ??
                    (sermon.dept === 'youth'
                      ? 'youth'
                      : sermon.dept === 'teen'
                        ? 'teen'
                        : 'sunday_am');
                  const catMeta = CATEGORY_META[cat];

                  return (
                    <div
                      key={sermon.id}
                      className="group flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-amber-50/50 sm:px-4"
                    >
                      <CategoryIconBox category={cat} size="sm" />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <a
                            href={`https://www.youtube.com/watch?v=${sermon.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate text-[13px] font-bold text-stone-900 group-hover:text-amber-800"
                          >
                            {sermon.title}
                          </a>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-500">
                          <span className="font-semibold text-stone-600">
                            {catMeta.label}
                          </span>
                          <span className="text-stone-300">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenInBible(
                                firstRef.bookId,
                                firstRef.chapter,
                                firstRef.startVerse
                              )
                            }
                            className="font-semibold text-amber-700 hover:underline cursor-pointer truncate max-w-[160px] sm:max-w-none"
                            title="성경 하이라이트에서 보기"
                          >
                            {sermon.passage}
                          </button>
                          <span className="text-stone-300">·</span>
                          <span className="text-stone-600">{sermon.preacher}</span>
                          {sermon.date && (
                            <>
                              <span className="text-stone-300">·</span>
                              <span className="tabular-nums text-stone-400">{sermon.date}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <a
                        href={`https://www.youtube.com/watch?v=${sermon.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        aria-label="유튜브에서 보기"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </a>
                    </div>
                  );
                })}
              </div>

              {visibleCount < filteredSermons.length && (
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
                    className="rounded-xl border border-stone-300 bg-white px-5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                  >
                    더 보기 ({Math.min(visibleCount, filteredSermons.length).toLocaleString()} / {filteredSermons.length.toLocaleString()}편)
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredSermons.slice(0, visibleCount).map(sermon => {
                  const firstRef = getSortRef(sermon, selectedBookId);
                  const cat: SermonCategory =
                    sermon.category ??
                    (sermon.dept === 'youth'
                      ? 'youth'
                      : sermon.dept === 'teen'
                        ? 'teen'
                        : 'sunday_am');
                  return (
                    <article
                      key={sermon.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-stone-200/80 bg-white transition-all hover:border-amber-300 hover:shadow-md"
                    >
                      <a
                        href={`https://www.youtube.com/watch?v=${sermon.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative aspect-video w-full overflow-hidden bg-stone-900"
                      >
                        <img
                          src={`https://i.ytimg.com/vi/${sermon.id}/mqdefault.jpg`}
                          alt={sermon.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-600/90 text-white opacity-0 shadow-lg transition-all group-hover:scale-100 group-hover:opacity-100 scale-90">
                            <Play className="h-5 w-5 fill-current ml-0.5" />
                          </div>
                        </div>
                        {sermon.duration && (
                          <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-medium text-white tabular-nums">
                            {sermon.duration}
                          </span>
                        )}
                      </a>

                      <div className="flex flex-1 flex-col justify-between p-3.5">
                        <div>
                          <div className="mb-1.5 flex items-center gap-1.5 min-w-0">
                            <CategoryPill category={cat} />
                            <button
                              type="button"
                              onClick={() =>
                                onOpenInBible(
                                  firstRef.bookId,
                                  firstRef.chapter,
                                  firstRef.startVerse
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200/80 hover:bg-amber-100 transition-colors cursor-pointer truncate min-w-0"
                              title="성경 하이라이트에서 이 본문 보기"
                            >
                              <BookOpen className="h-3 w-3 shrink-0" />
                              <span className="truncate">{sermon.passage}</span>
                            </button>
                          </div>

                          <a
                            href={`https://www.youtube.com/watch?v=${sermon.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="line-clamp-2 text-sm font-bold text-stone-900 group-hover:text-amber-800 leading-snug"
                          >
                            {sermon.title}
                          </a>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2.5 text-xs text-stone-500">
                          <span className="inline-flex items-center gap-1 font-medium text-stone-700">
                            <User className="h-3.5 w-3.5 text-stone-400" />
                            {sermon.preacher}
                          </span>
                          <div className="flex items-center gap-2">
                            {sermon.date && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Calendar className="h-3 w-3 text-stone-400" />
                                {sermon.date}
                              </span>
                            )}
                            <a
                              href={`https://www.youtube.com/watch?v=${sermon.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-stone-400 hover:text-amber-700"
                              aria-label="유튜브에서 보기"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {visibleCount < filteredSermons.length && (
                <div className="mt-5 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
                    className="rounded-xl border border-stone-300 bg-white px-5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                  >
                    더 보기 ({Math.min(visibleCount, filteredSermons.length).toLocaleString()} / {filteredSermons.length.toLocaleString()}편)
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Unmapped Youth Videos Section (shown when Youth filter is active) */}
        {categoryFilter === 'youth' && unmappedYouth.length > 0 && (
          <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  청년부 예배 영상 — 본문 미기재 ({unmappedYouth.length}편)
                </h3>
                <p className="text-xs text-stone-500">
                  유튜브 제목·설명란에 성경 본문이 아직 적혀있지 않아 성경별 통계에는 포함되지 않지만, 바로 시청하실 수 있습니다. (설명란에 본문이 추가되면 다음 주 자동 동기화 시 성경별 통계에 반영됩니다.)
                </p>
              </div>
              <a
                href="https://www.youtube.com/@%EB%AA%85%EB%A5%9C%EA%B5%90%ED%9A%8C%EC%A0%9C1%EC%B2%AD%EB%85%84/streams"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <span>청년부 유튜브 바로가기</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200/80">
              {unmappedYouth.slice(0, unmappedVisibleCount).map(v => (
                <a
                  key={v.id}
                  href={`https://www.youtube.com/watch?v=${v.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-indigo-50/50 sm:px-4"
                >
                  <CategoryIconBox category="youth" size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-stone-900 group-hover:text-indigo-800">
                      {v.title}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-stone-500">
                      <span>{v.preacher}</span>
                      {v.date && (
                        <>
                          <span className="text-stone-300">·</span>
                          <span className="tabular-nums text-stone-400">{v.date}</span>
                        </>
                      )}
                      {v.duration && (
                        <>
                          <span className="text-stone-300">·</span>
                          <span className="tabular-nums text-stone-400">{v.duration}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <Play className="h-3.5 w-3.5 shrink-0 fill-current text-stone-400 group-hover:text-red-600" />
                </a>
              ))}
            </div>

            {unmappedVisibleCount < unmappedYouth.length && (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => setUnmappedVisibleCount(c => c + 30)}
                  className="rounded-xl border border-stone-300 bg-white px-5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  더 보기 ({Math.min(unmappedVisibleCount, unmappedYouth.length)} / {unmappedYouth.length}편)
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      <StatDetailModal
        type={statModal}
        onClose={() => setStatModal(null)}
        bibleIndex={bibleIndex}
        byBook={byBook}
        allFilteredSermons={allFilteredSermons}
        coveredBooks={coveredBooks}
        coveredVerses={coveredVerses}
        onSelectChapterInBible={(bId, ch) => onOpenInBible(bId, ch)}
        onSelectPreacher={name => {
          onSelectBook(null);
          setPreacherFilter(name);
          setVisibleCount(PAGE_SIZE);
          setTimeout(() => {
            detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 50);
        }}
      />
    </div>
  );
}
