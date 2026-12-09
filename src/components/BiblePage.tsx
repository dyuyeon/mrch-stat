import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { BibleBookData, BibleIndex, Sermon, SermonCategory } from '../types';
import type { BookAggregate } from '../hooks/useArchiveData';
import { CategoryIconBox, CategoryPill } from './CategoryBadge';

interface BiblePageProps {
  bibleIndex: BibleIndex;
  byBook: Map<number, BookAggregate>;
  bookId: number;
  chapter: number;
  targetVerse: number | null;
  onChangeLocation: (bookId: number, chapter: number) => void;
  onOpenStats: (bookId: number, chapter: number) => void;
}

const bookCache = new Map<number, BibleBookData>();

interface PopoverState {
  verse: number;
  sermons: Sermon[];
  x: number;
  y: number;
  placeAbove: boolean;
  pinned: boolean;
}

function getHighlightClass(count: number, isActive: boolean) {
  if (count === 0) return '';
  const ring = isActive ? ' ring-2 ring-amber-600/70' : '';
  if (count === 1) {
    return `bg-amber-100/90 hover:bg-amber-200/80 text-stone-900${ring}`;
  }
  if (count === 2) {
    return `bg-amber-200/90 hover:bg-amber-300/85 text-stone-950${ring}`;
  }
  if (count === 3) {
    return `bg-amber-300/85 hover:bg-amber-400/80 text-stone-950${ring}`;
  }
  return `bg-amber-400/80 hover:bg-amber-500/80 text-stone-950 font-medium${ring}`;
}

export function BiblePage({
  bibleIndex,
  byBook,
  bookId,
  chapter,
  targetVerse,
  onChangeLocation,
  onOpenStats,
}: BiblePageProps) {
  const [bookData, setBookData] = useState<BibleBookData | null>(
    () => bookCache.get(bookId) ?? null
  );
  const [loadingBook, setLoadingBook] = useState(!bookCache.has(bookId));
  const [testamentTab, setTestamentTab] = useState<'OT' | 'NT'>(() =>
    bookId <= 39 ? 'OT' : 'NT'
  );
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const bookMeta = useMemo(
    () => bibleIndex.books.find(b => b.id === bookId) ?? bibleIndex.books[0],
    [bibleIndex.books, bookId]
  );

  const safeChapter = Math.max(1, Math.min(chapter, bookMeta.chapterCount));
  const bookAgg = byBook.get(bookMeta.id);
  const unit = bookMeta.id === 19 ? '편' : '장';

  useEffect(() => {
    setTestamentTab(bookId <= 39 ? 'OT' : 'NT');
  }, [bookId]);

  useEffect(() => {
    setPopover(null);
    const cached = bookCache.get(bookId);
    if (cached) {
      setBookData(cached);
      setLoadingBook(false);
      return;
    }

    let cancelled = false;
    setLoadingBook(true);
    const base = import.meta.env.BASE_URL || './';
    const fileNum = String(bookId).padStart(2, '0');
    fetch(`${base}data/bible/${fileNum}.json`)
      .then(r => {
        if (!r.ok) throw new Error('성경 데이터를 불러오지 못했습니다.');
        return r.json();
      })
      .then((data: BibleBookData) => {
        bookCache.set(bookId, data);
        if (!cancelled) {
          setBookData(data);
          setLoadingBook(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingBook(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bookId]);

  // Scroll to targetVerse when navigating from Page 1
  useEffect(() => {
    if (!targetVerse || loadingBook) return;
    const el = document.getElementById(`verse-${targetVerse}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [targetVerse, loadingBook, bookId, safeChapter]);

  // Close pinned popover on Escape or scroll
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setPopover(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const verses = bookData?.chapters?.[safeChapter - 1] ?? [];

  const chapterHighlightStats = useMemo(() => {
    let highlightedVerses = 0;
    const chapterSermonCount = bookAgg?.chapterSermons.get(safeChapter)?.length ?? 0;
    for (let v = 1; v <= verses.length; v++) {
      if ((bookAgg?.verseSermons.get(`${safeChapter}:${v}`)?.length ?? 0) > 0) {
        highlightedVerses++;
      }
    }
    return { highlightedVerses, chapterSermonCount };
  }, [bookAgg, safeChapter, verses.length]);

  const sidebarBooks = useMemo(
    () => bibleIndex.books.filter(b => b.testament === testamentTab),
    [bibleIndex.books, testamentTab]
  );

  function cancelClose() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function scheduleClose() {
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      setPopover(prev => (prev?.pinned ? prev : null));
    }, 180);
  }

  function openPopoverForElement(
    el: HTMLElement,
    verse: number,
    sermons: Sermon[],
    pinned: boolean
  ) {
    cancelClose();
    const rect = el.getBoundingClientRect();
    const popoverWidth = Math.min(380, window.innerWidth - 24);
    const idealX = rect.left + rect.width / 2 - popoverWidth / 2;
    const clampedX = Math.max(12, Math.min(idealX, window.innerWidth - popoverWidth - 12));
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceBelow < 260 && rect.top > 240;
    const y = placeAbove ? rect.top - 10 : rect.bottom + 10;

    setPopover({
      verse,
      sermons,
      x: clampedX,
      y,
      placeAbove,
      pinned,
    });
  }

  function goPrevChapter() {
    if (safeChapter > 1) {
      onChangeLocation(bookId, safeChapter - 1);
    } else if (bookId > 1) {
      const prevBook = bibleIndex.books.find(b => b.id === bookId - 1);
      if (prevBook) onChangeLocation(prevBook.id, prevBook.chapterCount);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goNextChapter() {
    if (safeChapter < bookMeta.chapterCount) {
      onChangeLocation(bookId, safeChapter + 1);
    } else if (bookId < 66) {
      onChangeLocation(bookId + 1, 1);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
        {/* Left Sidebar: Book Picker (Desktop) */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 rounded-2xl border border-stone-200/90 bg-white p-3 shadow-xs">
            <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => setTestamentTab('OT')}
                className={`rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  testamentTab === 'OT'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                구약 (39)
              </button>
              <button
                type="button"
                onClick={() => setTestamentTab('NT')}
                className={`rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  testamentTab === 'NT'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                신약 (27)
              </button>
            </div>

            <div className="max-h-[calc(100vh-11rem)] space-y-0.5 overflow-y-auto pr-1">
              {sidebarBooks.map(b => {
                const count = byBook.get(b.id)?.sermons.length ?? 0;
                const isSelected = b.id === bookMeta.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onChangeLocation(b.id, 1)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-600 font-bold text-white'
                        : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <span className="truncate">{b.name}</span>
                    {count > 0 && (
                      <span
                        className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                          isSelected
                            ? 'bg-amber-500 text-white'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Bible Reader */}
        <main className="min-w-0 space-y-4">
          {/* Mobile Book/Chapter Selector */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200/90 bg-white p-3 shadow-xs lg:hidden">
            <select
              value={bookMeta.id}
              onChange={e => onChangeLocation(Number(e.target.value), 1)}
              className="flex-1 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-800"
            >
              <optgroup label="구약 성경">
                {bibleIndex.books
                  .filter(b => b.testament === 'OT')
                  .map(b => {
                    const cnt = byBook.get(b.id)?.sermons.length ?? 0;
                    return (
                      <option key={b.id} value={b.id}>
                        {b.name} {cnt > 0 ? `(${cnt}편)` : ''}
                      </option>
                    );
                  })}
              </optgroup>
              <optgroup label="신약 성경">
                {bibleIndex.books
                  .filter(b => b.testament === 'NT')
                  .map(b => {
                    const cnt = byBook.get(b.id)?.sermons.length ?? 0;
                    return (
                      <option key={b.id} value={b.id}>
                        {b.name} {cnt > 0 ? `(${cnt}편)` : ''}
                      </option>
                    );
                  })}
              </optgroup>
            </select>

            <select
              value={safeChapter}
              onChange={e => onChangeLocation(bookMeta.id, Number(e.target.value))}
              className="w-28 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-800"
            >
              {Array.from({ length: bookMeta.chapterCount }, (_, i) => i + 1).map(c => {
                const cnt = bookAgg?.chapterSermons.get(c)?.length ?? 0;
                return (
                  <option key={c} value={c}>
                    {c}{unit} {cnt > 0 ? `(${cnt})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Chapter Navigation Pills */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-stone-900">
                  {bookMeta.name} {safeChapter}{unit}
                </h2>
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-500">
                  개역한글판
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenStats(bookMeta.id, safeChapter)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 hover:text-amber-800 cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>통계 보기</span>
                </button>
                <button
                  type="button"
                  onClick={goPrevChapter}
                  disabled={bookId === 1 && safeChapter === 1}
                  className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-50 disabled:opacity-35 cursor-pointer"
                  aria-label="이전 장"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextChapter}
                  disabled={bookId === 66 && safeChapter === bookMeta.chapterCount}
                  className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-50 disabled:opacity-35 cursor-pointer"
                  aria-label="다음 장"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Chapter Grid */}
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1">
              {Array.from({ length: bookMeta.chapterCount }, (_, i) => i + 1).map(c => {
                const cnt = bookAgg?.chapterSermons.get(c)?.length ?? 0;
                const isSelected = c === safeChapter;
                const heatBg =
                  cnt >= 4
                    ? 'bg-amber-300/85 text-amber-950 hover:bg-amber-300'
                    : cnt >= 2
                      ? 'bg-amber-200/85 text-amber-950 hover:bg-amber-200'
                      : cnt === 1
                        ? 'bg-amber-100 text-amber-900 hover:bg-amber-200/70'
                        : 'bg-stone-100/80 text-stone-500 hover:bg-stone-200/70';
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChangeLocation(bookMeta.id, c)}
                    title={cnt > 0 ? `${bookMeta.name} ${c}${unit} · 설교 ${cnt}편` : `${bookMeta.name} ${c}${unit}`}
                    className={`h-7 min-w-7 rounded-md px-1.5 text-xs font-medium tabular-nums transition-all cursor-pointer ${heatBg} ${
                      isSelected ? 'ring-2 ring-amber-600 ring-offset-1 font-bold' : ''
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Highlight Legend & Chapter Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-amber-50/60 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-1.5 text-amber-950">
              <Sparkles className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              {chapterHighlightStats.chapterSermonCount > 0 ? (
                <span>
                  이 {unit}은{' '}
                  <strong>{chapterHighlightStats.chapterSermonCount}편</strong>의 설교에서{' '}
                  <strong>{chapterHighlightStats.highlightedVerses}개 구절</strong>이 다루어졌습니다.
                  하이라이트된 구절에 커서를 올려보세요!
                </span>
              ) : (
                <span className="text-stone-600">
                  이 {unit}은 아직 유튜브 라이브에서 설교된 기록이 없습니다. 노란색으로 표시된 {unit}을 선택해보세요.
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-stone-600 shrink-0">
              <span className="rounded px-1.5 py-0.5 bg-amber-100/90 text-stone-800">1회</span>
              <span className="rounded px-1.5 py-0.5 bg-amber-200/90 text-stone-900">2회</span>
              <span className="rounded px-1.5 py-0.5 bg-amber-300/85 text-stone-950">3회</span>
              <span className="rounded px-1.5 py-0.5 bg-amber-400/80 text-stone-950 font-medium">4회+</span>
            </div>
          </div>

          {/* Bible Verses Reading Sheet */}
          <article className="rounded-2xl border border-stone-200/90 bg-white px-5 py-7 shadow-xs sm:px-9 sm:py-9">
            {loadingBook ? (
              <div className="space-y-3 py-8">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-5 animate-pulse rounded bg-stone-100"
                    style={{ width: `${75 + ((i * 17) % 25)}%` }}
                  />
                ))}
              </div>
            ) : (
              <div className="space-y-2.5 font-serif text-[16.5px] leading-[1.95] text-stone-800 sm:text-[17.5px]">
                {verses.map((text, idx) => {
                  const verseNum = idx + 1;
                  const verseSermons = bookAgg?.verseSermons.get(`${safeChapter}:${verseNum}`) ?? [];
                  const count = verseSermons.length;
                  const isPopoverActive = popover?.verse === verseNum;
                  const isTarget = targetVerse === verseNum;

                  return (
                    <div
                      key={verseNum}
                      id={`verse-${verseNum}`}
                      className={`group relative flex items-baseline gap-3 rounded-lg px-2 py-0.5 transition-colors ${
                        isTarget ? 'ring-2 ring-amber-500/60 bg-amber-50/40' : ''
                      }`}
                    >
                      <span
                        className={`w-7 shrink-0 select-none text-right font-sans text-xs tabular-nums ${
                          count > 0 ? 'font-bold text-amber-700' : 'text-stone-400'
                        }`}
                      >
                        {verseNum}
                      </span>

                      <p className="flex-1">
                        {count > 0 ? (
                          <span
                            role="button"
                            tabIndex={0}
                            onMouseEnter={e => {
                              if (!popover?.pinned) {
                                openPopoverForElement(e.currentTarget, verseNum, verseSermons, false);
                              }
                            }}
                            onMouseLeave={scheduleClose}
                            onClick={e => {
                              e.stopPropagation();
                              if (popover?.pinned && popover.verse === verseNum) {
                                setPopover(null);
                              } else {
                                openPopoverForElement(e.currentTarget, verseNum, verseSermons, true);
                              }
                            }}
                            onKeyDown={e => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                openPopoverForElement(e.currentTarget, verseNum, verseSermons, true);
                              }
                            }}
                            className={`cursor-pointer rounded-sm px-1 py-0.5 transition-all box-decoration-clone ${getHighlightClass(
                              count,
                              isPopoverActive
                            )}`}
                          >
                            {text}
                            <sup className="ml-1 inline-flex items-center rounded bg-amber-700/90 px-1 py-0.5 font-sans text-[10px] font-bold leading-none text-white align-super">
                              {count}
                            </sup>
                          </span>
                        ) : (
                          <span>{text}</span>
                        )}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Prev/Next Chapter Buttons */}
            <div className="mt-8 flex items-center justify-between border-t border-stone-100 pt-5">
              <button
                type="button"
                onClick={goPrevChapter}
                disabled={bookId === 1 && safeChapter === 1}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>이전 {unit}</span>
              </button>
              <span className="text-xs text-stone-400">
                {bookMeta.name} {safeChapter} / {bookMeta.chapterCount}{unit}
              </span>
              <button
                type="button"
                onClick={goNextChapter}
                disabled={bookId === 66 && safeChapter === bookMeta.chapterCount}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-35 cursor-pointer"
              >
                <span>다음 {unit}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </article>
        </main>
      </div>

      {/* Floating Hover / Pinned Popover for Highlighted Verse */}
      {popover && (
        <div
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          style={{
            position: 'fixed',
            left: `${popover.x}px`,
            top: `${popover.y}px`,
            transform: popover.placeAbove ? 'translateY(-100%)' : 'none',
            width: 'min(380px, calc(100vw - 24px))',
          }}
          className="z-50 overflow-hidden rounded-2xl border border-amber-300/90 bg-white shadow-2xl ring-1 ring-black/5"
        >
          <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50/90 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-amber-950">
                {bookMeta.name} {safeChapter}{unit} {popover.verse}절
              </span>
              <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                {popover.sermons.length}회 설교됨
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPopover(null)}
              className="rounded-md p-0.5 text-amber-900/60 hover:bg-amber-200/60 hover:text-amber-950 cursor-pointer"
              aria-label="닫기"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-80 divide-y divide-stone-100 overflow-y-auto p-2">
            {popover.sermons.map(sermon => {
              const cat: SermonCategory =
                sermon.category ??
                (sermon.dept === 'youth'
                  ? 'youth'
                  : sermon.dept === 'teen'
                    ? 'teen'
                    : 'sunday_am');
              return (
                <a
                  key={sermon.id}
                  href={`https://www.youtube.com/watch?v=${sermon.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center sm:items-start gap-2.5 sm:gap-3 rounded-xl p-2 transition-colors hover:bg-amber-50/70"
                >
                  {/* Mobile: Category icon (no thumbnail) */}
                  <div className="sm:hidden">
                    <CategoryIconBox category={cat} size="sm" />
                  </div>

                  {/* Desktop: YouTube thumbnail */}
                  <div className="relative hidden sm:block h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-stone-900">
                    <img
                      src={`https://i.ytimg.com/vi/${sermon.id}/mqdefault.jpg`}
                      alt={sermon.title}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100">
                      <Play className="h-5 w-5 fill-white text-white" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="hidden sm:inline-flex">
                        <CategoryPill category={cat} />
                      </span>
                      <p className="whitespace-normal break-keep text-[11px] font-semibold text-amber-700">
                        {sermon.passage}
                      </p>
                    </div>
                    <p className="mt-0.5 whitespace-normal break-keep text-xs font-bold text-stone-900 group-hover:text-amber-800 leading-snug">
                      {sermon.title}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-stone-500">
                      <span className="inline-flex items-center gap-0.5 font-medium text-stone-700">
                        <User className="h-3 w-3 text-stone-400" />
                        {sermon.preacher}
                      </span>
                      {sermon.date && (
                        <span className="inline-flex items-center gap-0.5 tabular-nums">
                          <Calendar className="h-3 w-3 text-stone-400" />
                          {sermon.date}
                        </span>
                      )}
                      <ExternalLink className="ml-auto h-3 w-3 text-stone-400 group-hover:text-amber-700" />
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
