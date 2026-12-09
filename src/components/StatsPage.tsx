import { useEffect, useMemo, useRef, useState } from 'react';
import {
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
  type BibleIndex,
  type CategoryFilter,
  type Sermon,
  type SermonCategory,
  type UnmappedVideo,
} from '../types';
import type { BookAggregate } from '../hooks/useArchiveData';
import { ChapterChart } from './ChapterChart';
import { CategoryIconBox, CategoryPill } from './CategoryBadge';

interface StatsPageProps {
  bibleIndex: BibleIndex;
  byBook: Map<number, BookAggregate>;
  totalSermons: number;
  coveredBooks: number;
  coveredVerses: number;
  preacherCount: number;
  maxBookSermons: number;
  selectedBookId: number;
  selectedChapter: number | null;
  categoryFilter: CategoryFilter;
  unmappedYouth: UnmappedVideo[];
  onSelectBook: (bookId: number) => void;
  onSelectChapter: (chapter: number | null) => void;
  onOpenInBible: (bookId: number, chapter: number, verse?: number) => void;
}

const PAGE_SIZE = 24;

export function StatsPage({
  bibleIndex,
  byBook,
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
  const [searchQuery, setSearchQuery] = useState('');
  const [preacherFilter, setPreacherFilter] = useState('ALL');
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

  const selectedBook = useMemo(
    () => bibleIndex.books.find(b => b.id === selectedBookId) ?? bibleIndex.books[0],
    [bibleIndex.books, selectedBookId]
  );

  const bookAgg = byBook.get(selectedBook.id);

  const preachersInBook = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of bookAgg?.sermons ?? []) {
      counts.set(s.preacher, (counts.get(s.preacher) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [bookAgg]);

  const filteredSermons = useMemo(() => {
    const base: Sermon[] =
      selectedChapter !== null
        ? (bookAgg?.chapterSermons.get(selectedChapter) ?? [])
        : (bookAgg?.sermons ?? []);

    const q = searchQuery.trim().toLowerCase();
    return base.filter(s => {
      if (preacherFilter !== 'ALL' && s.preacher !== preacherFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.passage.toLowerCase().includes(q) ||
        s.preacher.toLowerCase().includes(q) ||
        s.date.includes(q)
      );
    });
  }, [bookAgg, selectedChapter, searchQuery, preacherFilter]);

  function handleBookClick(bookId: number) {
    onSelectBook(bookId);
    setSearchQuery('');
    setPreacherFilter('ALL');
    setVisibleCount(PAGE_SIZE);
    setTimeout(() => {
      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }

  function getBookTileStyle(count: number, isSelected: boolean) {
    if (isSelected) {
      return 'border-amber-600 bg-amber-600 text-white shadow-sm ring-2 ring-amber-300';
    }
    if (count === 0) {
      return 'border-stone-200/80 bg-stone-50/70 text-stone-400 hover:border-stone-300 hover:bg-stone-100';
    }
    const ratio = count / maxBookSermons;
    if (ratio >= 0.55) {
      return 'border-amber-400 bg-amber-200/80 text-amber-950 hover:bg-amber-200';
    }
    if (ratio >= 0.25) {
      return 'border-amber-300 bg-amber-100/90 text-amber-950 hover:bg-amber-200/70';
    }
    if (ratio >= 0.08) {
      return 'border-amber-200 bg-amber-50 text-stone-800 hover:bg-amber-100/80';
    }
    return 'border-stone-200 bg-white text-stone-700 hover:border-amber-300 hover:bg-amber-50/50';
  }

  const verseCoveragePct = ((coveredVerses / bibleIndex.totalVerses) * 100).toFixed(1);
  const unit = selectedBook.id === 19 ? '편' : '장';

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Overview Summary Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">분류된 설교 영상</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
            {totalSermons.toLocaleString()}
            <span className="ml-1 text-sm font-normal text-stone-500">편</span>
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">다룬 성경 권수</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-amber-700 tabular-nums">
            {coveredBooks}
            <span className="ml-1 text-sm font-normal text-stone-500">/ 66권</span>
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">설교된 성경 구절</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
            {coveredVerses.toLocaleString()}
            <span className="ml-1 text-sm font-normal text-stone-500">절 ({verseCoveragePct}%)</span>
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">설교자</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
            {preacherCount}
            <span className="ml-1 text-sm font-normal text-stone-500">명</span>
          </p>
        </div>
      </section>

      {/* 66 Books Selector Grid */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              성경 66권 (창세기 ~ 요한계시록)
            </h2>
            <p className="text-xs text-stone-500">
              성경을 선택하면 장별 설교 빈도 그래프와 유튜브 설교 목록을 확인할 수 있습니다. 색이 진할수록 설교가 많은 성경입니다.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
            <span>적음</span>
            <span className="h-3 w-3 rounded-xs border border-stone-200 bg-stone-50" />
            <span className="h-3 w-3 rounded-xs border border-amber-200 bg-amber-50" />
            <span className="h-3 w-3 rounded-xs border border-amber-300 bg-amber-100" />
            <span className="h-3 w-3 rounded-xs border border-amber-400 bg-amber-200" />
            <span>많음</span>
          </div>
        </div>

        {/* Old Testament */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-700">
              구약 성경 · 39권
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-13">
            {otBooks.map(book => {
              const count = byBook.get(book.id)?.sermons.length ?? 0;
              const isSelected = book.id === selectedBook.id;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => handleBookClick(book.id)}
                  className={`flex flex-col items-center justify-center rounded-xl border px-1.5 py-2 text-center transition-all cursor-pointer ${getBookTileStyle(
                    count,
                    isSelected
                  )}`}
                >
                  <span className="text-xs font-semibold leading-tight truncate max-w-full">
                    {book.name}
                  </span>
                  <span
                    className={`mt-0.5 text-[10px] tabular-nums ${
                      isSelected
                        ? 'text-amber-100'
                        : count > 0
                          ? 'text-amber-800/80 font-medium'
                          : 'text-stone-400'
                    }`}
                  >
                    {count}편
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
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 md:grid-cols-9">
            {ntBooks.map(book => {
              const count = byBook.get(book.id)?.sermons.length ?? 0;
              const isSelected = book.id === selectedBook.id;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => handleBookClick(book.id)}
                  className={`flex flex-col items-center justify-center rounded-xl border px-1.5 py-2 text-center transition-all cursor-pointer ${getBookTileStyle(
                    count,
                    isSelected
                  )}`}
                >
                  <span className="text-xs font-semibold leading-tight truncate max-w-full">
                    {book.name}
                  </span>
                  <span
                    className={`mt-0.5 text-[10px] tabular-nums ${
                      isSelected
                        ? 'text-amber-100'
                        : count > 0
                          ? 'text-amber-800/80 font-medium'
                          : 'text-stone-400'
                    }`}
                  >
                    {count}편
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Selected Book Detail Section */}
      <div ref={detailRef} className="scroll-mt-20 space-y-5">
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

        {/* Chapter Frequency Bar Chart */}
        <ChapterChart
          book={selectedBook}
          chapterSermons={bookAgg?.chapterSermons ?? new Map()}
          selectedChapter={selectedChapter}
          onSelectChapter={ch => {
            onSelectChapter(ch);
            setVisibleCount(PAGE_SIZE);
          }}
        />

        {/* Sermon List Panel */}
        <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-stone-900">
                {selectedBook.name}{' '}
                {selectedChapter !== null ? `${selectedChapter}${unit}` : '전체'} 설교 목록
              </h3>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600 tabular-nums">
                {filteredSermons.length}편
              </span>
              {selectedChapter !== null && (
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
                  className="w-48 rounded-lg border border-stone-200 bg-stone-50 py-1.5 pl-8 pr-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:outline-none sm:w-56"
                />
              </div>

              {preachersInBook.length > 1 && (
                <select
                  value={preacherFilter}
                  onChange={e => {
                    setPreacherFilter(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs text-stone-700 focus:border-amber-500 focus:bg-white focus:outline-none"
                >
                  <option value="ALL">전체 설교자</option>
                  {preachersInBook.map(([p, cnt]) => (
                    <option key={p} value={p}>
                      {p} ({cnt})
                    </option>
                  ))}
                </select>
              )}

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
              {selectedChapter !== null && (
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
                  const firstRef =
                    sermon.refs.find(r => r.bookId === selectedBook.id) ?? sermon.refs[0];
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
                    더 보기 ({Math.min(visibleCount, filteredSermons.length)} / {filteredSermons.length}편)
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredSermons.slice(0, visibleCount).map(sermon => {
                  const firstRef =
                    sermon.refs.find(r => r.bookId === selectedBook.id) ?? sermon.refs[0];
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
                    더 보기 ({Math.min(visibleCount, filteredSermons.length)} / {filteredSermons.length}편)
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
    </div>
  );
}
