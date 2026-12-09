import { useMemo, useState } from 'react';
import { BarChart3, LayoutGrid } from 'lucide-react';
import type { BibleBookMeta, Sermon } from '../types';

interface ChapterChartProps {
  book: BibleBookMeta;
  chapterSermons: Map<number, Sermon[]>;
  selectedChapter: number | null;
  onSelectChapter: (chapter: number | null) => void;
}

export function ChapterChart({
  book,
  chapterSermons,
  selectedChapter,
  onSelectChapter,
}: ChapterChartProps) {
  const [hoveredChapter, setHoveredChapter] = useState<number | null>(null);
  const [displayMode, setDisplayMode] = useState<'chart' | 'buttons'>('chart');
  const unit = book.id === 19 ? '편' : '장';

  const { bars, maxCount, coveredChapters } = useMemo(() => {
    let max = 0;
    let covered = 0;
    const list: { chapter: number; count: number }[] = [];
    for (let c = 1; c <= book.chapterCount; c++) {
      const count = chapterSermons.get(c)?.length ?? 0;
      if (count > max) max = count;
      if (count > 0) covered++;
      list.push({ chapter: c, count });
    }
    return { bars: list, maxCount: Math.max(max, 1), coveredChapters: covered };
  }, [book.chapterCount, chapterSermons]);

  const activeInfoChapter = hoveredChapter ?? selectedChapter;
  const activeInfoCount = activeInfoChapter
    ? (chapterSermons.get(activeInfoChapter)?.length ?? 0)
    : null;

  const isScrollable = book.chapterCount > 45;

  function getHeatBg(count: number) {
    if (count === 0) return 'bg-stone-100/80 text-stone-400 border-stone-200/70 hover:bg-stone-200/70';
    const ratio = count / maxCount;
    if (ratio >= 0.75) return 'bg-amber-300/90 text-amber-950 border-amber-400/70 hover:bg-amber-300';
    if (ratio >= 0.45) return 'bg-amber-200/90 text-amber-950 border-amber-300/80 hover:bg-amber-200';
    if (ratio >= 0.2) return 'bg-amber-100/95 text-amber-900 border-amber-200/80 hover:bg-amber-200/60';
    return 'bg-amber-50 text-stone-800 border-amber-200/70 hover:bg-amber-100/80';
  }

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-stone-900">
            {book.name} {unit}별 설교 빈도
          </h3>
          <p className="text-xs text-stone-500">
            전체 {book.chapterCount}{unit} 중 <span className="font-semibold text-amber-700">{coveredChapters}{unit}</span>에서 설교됨 · 선택하면 해당 {unit}의 설교만 모아볼 수 있습니다
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {activeInfoChapter !== null && (
            <span className="rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-800 border border-amber-200">
              {book.name} {activeInfoChapter}{unit}: {activeInfoCount}회
            </span>
          )}
          {selectedChapter !== null && (
            <button
              type="button"
              onClick={() => onSelectChapter(null)}
              className="rounded-full bg-stone-100 px-2.5 py-1 font-medium text-stone-600 hover:bg-stone-200 cursor-pointer"
            >
              전체 {unit} 보기
            </button>
          )}
          <div className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-100 p-0.5">
            <button
              type="button"
              onClick={() => setDisplayMode('chart')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                displayMode === 'chart'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>그래프</span>
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('buttons')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                displayMode === 'buttons'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>버튼</span>
            </button>
          </div>
        </div>
      </div>

      {displayMode === 'chart' ? (
        <div className={isScrollable ? 'overflow-x-auto pb-2' : ''}>
          <div
            className="flex items-end gap-[3px] pt-6 pb-1 px-0.5"
            style={{
              height: '200px',
              minWidth: isScrollable ? `${book.chapterCount * 14}px` : undefined,
            }}
          >
            {bars.map(({ chapter, count }) => {
              const pct = count === 0 ? 0 : Math.max(10, Math.round((count / maxCount) * 100));
              const isSelected = selectedChapter === chapter;
              const isHovered = hoveredChapter === chapter;

              let barColor = 'bg-stone-200/80';
              if (count > 0) {
                const ratio = count / maxCount;
                if (ratio >= 0.75) barColor = 'bg-amber-500/90';
                else if (ratio >= 0.45) barColor = 'bg-amber-400/90';
                else if (ratio >= 0.2) barColor = 'bg-amber-300/90';
                else barColor = 'bg-amber-200/90';
                if (isHovered && !isSelected) barColor += ' brightness-95';
              }

              const selectedRing = isSelected
                ? ' ring-2 ring-amber-600 ring-offset-1'
                : '';

              const showLabel =
                book.chapterCount <= 30 ||
                chapter === 1 ||
                chapter === book.chapterCount ||
                chapter % 5 === 0;

              return (
                <button
                  key={chapter}
                  type="button"
                  onClick={() => onSelectChapter(isSelected ? null : chapter)}
                  onMouseEnter={() => setHoveredChapter(chapter)}
                  onMouseLeave={() => setHoveredChapter(null)}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end focus:outline-none cursor-pointer"
                  title={`${book.name} ${chapter}${unit}: ${count}회`}
                >
                  {count > 0 && (isHovered || isSelected || book.chapterCount <= 22) && (
                    <span
                      className={`mb-1 text-[10px] font-semibold tabular-nums leading-none ${
                        isSelected || isHovered ? 'text-amber-800' : 'text-stone-400'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-sm transition-all duration-150 ${barColor}${selectedRing}`}
                      style={{ height: count === 0 ? '4px' : `${pct}%` }}
                    />
                  </div>
                  <span
                    className={`mt-1.5 text-[10px] tabular-nums leading-none ${
                      isSelected
                        ? 'font-bold text-amber-800'
                        : showLabel
                          ? 'text-stone-500'
                          : 'text-transparent group-hover:text-stone-500'
                    }`}
                  >
                    {chapter}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10 md:grid-cols-12 lg:grid-cols-15 max-h-64 overflow-y-auto p-1">
          {bars.map(({ chapter, count }) => {
            const isSelected = selectedChapter === chapter;
            return (
              <button
                key={chapter}
                type="button"
                onClick={() => onSelectChapter(isSelected ? null : chapter)}
                onMouseEnter={() => setHoveredChapter(chapter)}
                onMouseLeave={() => setHoveredChapter(null)}
                className={`flex flex-col items-center justify-center rounded-lg border py-1.5 text-center transition-all cursor-pointer ${getHeatBg(
                  count
                )} ${isSelected ? 'ring-2 ring-amber-600 ring-offset-1 border-amber-600 font-bold' : ''}`}
                title={`${book.name} ${chapter}${unit}: ${count}회`}
              >
                <span className="text-xs font-semibold tabular-nums leading-tight">
                  {chapter}{unit}
                </span>
                <span className="text-[10px] tabular-nums opacity-75">
                  {count}편
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
