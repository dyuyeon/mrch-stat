import { useMemo } from 'react';
import { BookOpen, PieChart, UserCheck, Users, X } from 'lucide-react';
import {
  CATEGORY_META,
  type BibleIndex,
  type Sermon,
  type SermonCategory,
} from '../types';
import type { BookAggregate } from '../hooks/useArchiveData';
import { CategoryPill } from './CategoryBadge';

export type StatModalType = 'sermons' | 'books' | 'verses' | 'preachers' | null;

interface StatDetailModalProps {
  type: StatModalType;
  onClose: () => void;
  bibleIndex: BibleIndex;
  byBook: Map<number, BookAggregate>;
  allFilteredSermons: Sermon[];
  coveredBooks: number;
  coveredVerses: number;
  onSelectChapterInBible: (bookId: number, chapter: number) => void;
  onSelectPreacher: (preacher: string) => void;
}

const CATEGORY_HEX: Record<SermonCategory, string> = {
  sunday_am: '#d97706', // amber-600
  sunday_pm: '#ea580c', // orange-600
  dawn: '#0284c7',      // sky-600
  wednesday: '#7c3aed', // violet-600
  seasonal: '#e11d48',  // rose-600
  special: '#ca8a04',   // yellow-600
  youth: '#4f46e5',     // indigo-600
  teen: '#059669',      // emerald-600
};

const CATEGORY_ORDER: SermonCategory[] = [
  'sunday_am',
  'sunday_pm',
  'dawn',
  'wednesday',
  'seasonal',
  'special',
  'youth',
  'teen',
];

function DonutChart({
  slices,
  centerTop,
  centerBottom,
}: {
  slices: { label: string; value: number; color: string }[];
  centerTop: string;
  centerBottom: string;
}) {
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="relative flex h-44 w-44 shrink-0 items-center justify-center">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="#f5f5f4"
          strokeWidth="22"
        />
        {slices.map(slice => {
          if (slice.value <= 0) return null;
          const frac = slice.value / total;
          const dash = frac * circumference;
          const offset = -cumulative * circumference;
          cumulative += frac;
          return (
            <circle
              key={slice.label}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth="22"
              strokeDasharray={`${dash} ${circumference}`}
              strokeDashoffset={offset}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-bold tracking-tight text-stone-900 tabular-nums">
          {centerTop}
        </span>
        <span className="text-[11px] font-medium text-stone-500">{centerBottom}</span>
      </div>
    </div>
  );
}

export function StatDetailModal({
  type,
  onClose,
  bibleIndex,
  byBook,
  allFilteredSermons,
  coveredBooks,
  coveredVerses,
  onSelectChapterInBible,
  onSelectPreacher,
}: StatDetailModalProps) {
  // (a) Category breakdown
  const categoryBreakdown = useMemo(() => {
    const counts = new Map<SermonCategory, number>();
    for (const s of allFilteredSermons) {
      const cat: SermonCategory =
        s.category ??
        (s.dept === 'youth' ? 'youth' : s.dept === 'teen' ? 'teen' : 'sunday_am');
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return CATEGORY_ORDER.map(cat => ({
      cat,
      label: CATEGORY_META[cat].label,
      value: counts.get(cat) ?? 0,
      color: CATEGORY_HEX[cat],
    })).filter(x => x.value > 0);
  }, [allFilteredSermons]);

  // (b) Covered vs uncovered books
  const bookCoverage = useMemo(() => {
    const covered: { id: number; name: string; testament: 'OT' | 'NT'; count: number }[] = [];
    const uncovered: { id: number; name: string; testament: 'OT' | 'NT' }[] = [];
    let otCovered = 0;
    let ntCovered = 0;
    for (const b of bibleIndex.books) {
      const cnt = byBook.get(b.id)?.sermons.length ?? 0;
      if (cnt > 0) {
        covered.push({ id: b.id, name: b.name, testament: b.testament, count: cnt });
        if (b.testament === 'OT') otCovered++;
        else ntCovered++;
      } else {
        uncovered.push({ id: b.id, name: b.name, testament: b.testament });
      }
    }
    return { covered, uncovered, otCovered, ntCovered };
  }, [bibleIndex.books, byBook]);

  // (c) Verse coverage & 1,189-chapter reading table
  const verseStats = useMemo(() => {
    const totalVerses = bibleIndex.totalVerses;
    const pct = ((coveredVerses / totalVerses) * 100).toFixed(1);
    let coveredChapters = 0;
    for (const agg of byBook.values()) {
      coveredChapters += agg.chapterSermons.size;
    }
    return { totalVerses, pct, coveredChapters };
  }, [bibleIndex.totalVerses, coveredVerses, byBook]);

  // (d) Preachers list with roles
  const preacherProfiles = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        count: number;
        catCounts: Map<SermonCategory, number>;
        latestDate: string;
      }
    >();
    for (const s of allFilteredSermons) {
      const name = s.preacher || '박세덕 목사';
      const cat: SermonCategory =
        s.category ??
        (s.dept === 'youth' ? 'youth' : s.dept === 'teen' ? 'teen' : 'sunday_am');
      let entry = map.get(name);
      if (!entry) {
        entry = { name, count: 0, catCounts: new Map(), latestDate: s.date || '' };
        map.set(name, entry);
      }
      entry.count++;
      entry.catCounts.set(cat, (entry.catCounts.get(cat) ?? 0) + 1);
      if ((s.date || '') > entry.latestDate) entry.latestDate = s.date || '';
    }
    return [...map.values()]
      .sort((a, b) => b.count - a.count)
      .map(p => ({
        ...p,
        topCategories: [...p.catCounts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([cat]) => cat),
      }));
  }, [allFilteredSermons]);

  if (!type) return null;

  const titles: Record<Exclude<StatModalType, null>, string> = {
    sermons: '분류별 설교 영상 비율',
    books: '성경 66권 설교 현황',
    verses: '성경 구절 커버리지 & 성경통독표',
    preachers: `설교자 목록 (${preacherProfiles.length}명)`,
  };

  function getMiniCellColor(count: number) {
    if (count === 0) return 'bg-stone-100 hover:bg-stone-200';
    if (count === 1) return 'bg-amber-100 hover:bg-amber-200';
    if (count <= 3) return 'bg-amber-300 hover:bg-amber-400';
    if (count <= 6) return 'bg-amber-400 hover:bg-amber-500';
    return 'bg-amber-600 hover:bg-amber-700';
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 bg-amber-50/70 px-5 py-4">
          <div className="flex items-center gap-2">
            {type === 'sermons' && <PieChart className="h-4 w-4 text-amber-700" />}
            {type === 'books' && <BookOpen className="h-4 w-4 text-amber-700" />}
            {type === 'verses' && <BookOpen className="h-4 w-4 text-amber-700" />}
            {type === 'preachers' && <Users className="h-4 w-4 text-amber-700" />}
            <h3 className="text-base font-bold text-stone-900">{titles[type]}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-500 hover:bg-stone-200/60 hover:text-stone-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-5">
          {/* A. Sermons Pie Chart */}
          {type === 'sermons' && (
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
              <DonutChart
                slices={categoryBreakdown}
                centerTop={allFilteredSermons.length.toLocaleString()}
                centerBottom="총 설교 편수"
              />
              <div className="w-full flex-1 space-y-2">
                {categoryBreakdown.map(item => {
                  const pct = (
                    (item.value / Math.max(allFilteredSermons.length, 1)) *
                    100
                  ).toFixed(1);
                  return (
                    <div key={item.cat} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="font-semibold text-stone-800">{item.label}</span>
                        </div>
                        <span className="tabular-nums text-stone-600">
                          <strong className="text-stone-900">{item.value.toLocaleString()}편</strong> ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* B. Covered Books */}
          {type === 'books' && (
            <div className="space-y-5">
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <DonutChart
                  slices={[
                    { label: '다룬 성경', value: coveredBooks, color: '#d97706' },
                    { label: '미설교 성경', value: 66 - coveredBooks, color: '#e7e5e4' },
                  ]}
                  centerTop={`${coveredBooks} / 66`}
                  centerBottom={`${((coveredBooks / 66) * 100).toFixed(1)}%`}
                />
                <div className="w-full flex-1 space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span className="text-stone-700">구약 성경</span>
                      <span className="text-amber-800 tabular-nums">
                        {bookCoverage.otCovered} / 39권 ({((bookCoverage.otCovered / 39) * 100).toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-amber-500"
                        style={{ width: `${(bookCoverage.otCovered / 39) * 100}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span className="text-stone-700">신약 성경</span>
                      <span className="text-amber-800 tabular-nums">
                        {bookCoverage.ntCovered} / 27권 ({((bookCoverage.ntCovered / 27) * 100).toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-amber-600"
                        style={{ width: `${(bookCoverage.ntCovered / 27) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {bookCoverage.uncovered.length > 0 && (
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                  <p className="mb-2 text-xs font-bold text-stone-700">
                    아직 다루지 않은 성경 ({bookCoverage.uncovered.length}권)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {bookCoverage.uncovered.map(b => (
                      <span
                        key={b.id}
                        className="rounded-md border border-stone-200 bg-white px-2 py-0.5 text-xs text-stone-500"
                      >
                        {b.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* C. Verses Donut + 1,189-Chapter Bible Reading Table */}
          {type === 'verses' && (
            <div className="space-y-6">
              <div className="flex flex-col items-center gap-5 sm:flex-row">
                <DonutChart
                  slices={[
                    { label: '설교된 구절', value: coveredVerses, color: '#d97706' },
                    {
                      label: '미설교 구절',
                      value: Math.max(0, verseStats.totalVerses - coveredVerses),
                      color: '#e7e5e4',
                    },
                  ]}
                  centerTop={`${verseStats.pct}%`}
                  centerBottom="구절 커버리지"
                />
                <div className="space-y-1.5 text-sm text-stone-700">
                  <p>
                    전체 성경 <strong>{verseStats.totalVerses.toLocaleString()}절</strong> 중{' '}
                    <strong className="text-amber-700">{coveredVerses.toLocaleString()}절</strong>이
                    설교되었습니다.
                  </p>
                  <p className="text-xs text-stone-500">
                    전체 1,189장 중 <strong>{verseStats.coveredChapters.toLocaleString()}장</strong>에서
                    설교가 진행되었습니다. 아래 성경통독표에서 각 칸은 1장을 의미하며, 클릭하면 해당 장의 성경 하이라이트로 이동합니다.
                  </p>
                  <div className="flex items-center gap-1.5 pt-1 text-[11px] text-stone-500">
                    <span>설교 빈도:</span>
                    <span className="h-3 w-3 rounded-[2px] bg-stone-100 border border-stone-200" title="0회" />
                    <span>0</span>
                    <span className="h-3 w-3 rounded-[2px] bg-amber-100" title="1회" />
                    <span>1</span>
                    <span className="h-3 w-3 rounded-[2px] bg-amber-300" title="2-3회" />
                    <span>2-3</span>
                    <span className="h-3 w-3 rounded-[2px] bg-amber-400" title="4-6회" />
                    <span>4-6</span>
                    <span className="h-3 w-3 rounded-[2px] bg-amber-600" title="7회+" />
                    <span>7+</span>
                  </div>
                </div>
              </div>

              {/* 1,189-Chapter Bible Reading Chart */}
              <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-1.5">
                <p className="mb-2 text-xs font-bold text-stone-800">
                  성경통독표 (전체 66권 · 1,189장)
                </p>
                {bibleIndex.books.map(book => {
                  const agg = byBook.get(book.id);
                  const unit = book.id === 19 ? '편' : '장';
                  return (
                    <div key={book.id} className="flex items-start gap-2">
                      <span
                        className={`w-9 shrink-0 pt-0.5 text-right text-[10px] font-bold ${
                          book.testament === 'NT' ? 'text-amber-800' : 'text-stone-500'
                        }`}
                      >
                        {book.short}
                      </span>
                      <div className="flex flex-wrap gap-[2px]">
                        {Array.from({ length: book.chapterCount }, (_, idx) => {
                          const ch = idx + 1;
                          const cnt = agg?.chapterSermons.get(ch)?.length ?? 0;
                          return (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => {
                                onClose();
                                onSelectChapterInBible(book.id, ch);
                              }}
                              title={`${book.name} ${ch}${unit}: ${cnt}회 설교됨`}
                              className={`h-2.5 w-2.5 rounded-[2px] transition-transform hover:scale-125 cursor-pointer ${getMiniCellColor(
                                cnt
                              )}`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* D. Preachers List */}
          {type === 'preachers' && (
            <div className="space-y-2">
              <p className="text-xs text-stone-500 mb-3">
                설교자를 클릭하면 해당 설교자의 말씀 목록으로 바로 필터링됩니다.
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {preacherProfiles.map(p => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      onSelectPreacher(p.name);
                      onClose();
                    }}
                    className="flex items-center gap-3 rounded-xl border border-stone-200/80 bg-white p-3 text-left transition-all hover:border-amber-300 hover:bg-amber-50/40 cursor-pointer"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-stone-900 truncate">
                          {p.name}
                        </span>
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700 tabular-nums shrink-0">
                          {p.count.toLocaleString()}편
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {p.topCategories.map(cat => (
                          <CategoryPill key={cat} category={cat} />
                        ))}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
