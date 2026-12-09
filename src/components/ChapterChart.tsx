import { useMemo, useState } from 'react';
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

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-stone-900">
            {book.name} {unit}별 설교 빈도
          </h3>
          <p className="text-xs text-stone-500">
            전체 {book.chapterCount}{unit} 중 <span className="font-semibold text-amber-700">{coveredChapters}{unit}</span>에서 설교됨 · 막대를 클릭하면 해당 {unit}의 설교만 모아볼 수 있습니다
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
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
        </div>
      </div>

      <div className={isScrollable ? 'overflow-x-auto pb-2' : ''}>
        <div
          className="flex items-end gap-[3px] pt-6 pb-1"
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
              if (isSelected) {
                barColor = 'bg-amber-700 ring-2 ring-amber-400 ring-offset-1';
              } else if (isHovered) {
                barColor = 'bg-amber-600';
              } else {
                const ratio = count / maxCount;
                if (ratio >= 0.75) barColor = 'bg-amber-600/90';
                else if (ratio >= 0.45) barColor = 'bg-amber-500/85';
                else if (ratio >= 0.2) barColor = 'bg-amber-400/85';
                else barColor = 'bg-amber-300/90';
              }
            } else if (isSelected) {
              barColor = 'bg-stone-400 ring-2 ring-stone-300';
            }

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
                    className={`w-full rounded-t-sm transition-all duration-150 ${barColor}`}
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
    </div>
  );
}
