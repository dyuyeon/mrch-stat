import { Bell, BookOpen, Download, Play, Share, Smartphone, X } from 'lucide-react';
import { CATEGORY_META, type Sermon, type SermonCategory } from '../types';
import { CategoryIconBox } from './CategoryBadge';

interface UpdateBannerProps {
  visible: boolean;
  recentCount: number;
  onOpenRecent: () => void;
  onDismiss: () => void;
}

export function WeeklyUpdateBanner({
  visible,
  recentCount,
  onOpenRecent,
  onDismiss,
}: UpdateBannerProps) {
  if (!visible || recentCount === 0) return null;

  return (
    <div className="border-b border-amber-200 bg-gradient-to-r from-amber-50 via-amber-100/80 to-amber-50">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-950">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-600 text-white">
            <Bell className="h-3.5 w-3.5" />
          </span>
          <p className="font-medium">
            지난 주 설교 말씀 <strong className="font-bold text-amber-900">{recentCount}편</strong>이 업데이트되었습니다. 확인해보세요!
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenRecent}
            className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-bold text-white shadow-xs hover:bg-amber-700 cursor-pointer"
          >
            새 말씀 보기
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg p-1 text-amber-800/70 hover:bg-amber-200/60 hover:text-amber-950 cursor-pointer"
            aria-label="알림 닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface RecentSermonsModalProps {
  open: boolean;
  sermons: Sermon[];
  onClose: () => void;
  onOpenInBible: (bookId: number, chapter: number, verse?: number) => void;
}

export function RecentSermonsModal({
  open,
  sermons,
  onClose,
  onOpenInBible,
}: RecentSermonsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-100 bg-amber-50/80 px-5 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-700" />
            <h3 className="text-sm font-bold text-stone-900 sm:text-base">
              지난 주 업데이트된 설교 말씀 ({sermons.length}편)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-500 hover:bg-stone-200/60 hover:text-stone-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-stone-100 overflow-y-auto p-2">
          {sermons.map(sermon => {
            const cat: SermonCategory =
              sermon.category ??
              (sermon.dept === 'youth'
                ? 'youth'
                : sermon.dept === 'teen'
                  ? 'teen'
                  : 'sunday_am');
            const firstRef = sermon.refs[0];

            return (
              <div
                key={sermon.id}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-amber-50/50"
              >
                <CategoryIconBox category={cat} size="sm" />
                <div className="min-w-0 flex-1">
                  <a
                    href={`https://www.youtube.com/watch?v=${sermon.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block break-words text-xs sm:text-sm font-bold leading-snug text-stone-900 hover:text-amber-800"
                  >
                    {sermon.title}
                  </a>
                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px]">
                    <span className="font-semibold text-stone-600">
                      {CATEGORY_META[cat].label}
                    </span>
                    <span className="text-stone-300">·</span>
                    {firstRef && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenInBible(firstRef.bookId, firstRef.chapter, firstRef.startVerse);
                        }}
                        className="inline-flex items-center gap-0.5 font-semibold text-amber-700 hover:underline cursor-pointer"
                      >
                        <BookOpen className="h-3 w-3" />
                        <span>{sermon.passage}</span>
                      </button>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-stone-500">
                    <span>{sermon.preacher}</span>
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
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"
                  aria-label="유튜브에서 보기"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface InstallGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function InstallGuideModal({ open, onClose }: InstallGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-100 bg-amber-50/80 px-5 py-4">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-amber-700" />
            <h3 className="text-sm font-bold text-stone-900">웹앱(홈 화면) 설치 안내</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-500 hover:bg-stone-200/60 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs sm:text-sm text-stone-700 leading-relaxed">
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
            <p className="font-bold text-stone-900 flex items-center gap-1.5">
              <Share className="h-4 w-4 text-amber-600" />
              아이폰 (Safari)
            </p>
            <ol className="mt-1.5 list-decimal pl-5 space-y-1 text-xs text-stone-600">
              <li>브라우저 하단의 <strong>공유 버튼(□↑)</strong>을 눌러주세요.</li>
              <li>메뉴에서 <strong>&ldquo;홈 화면에 추가&rdquo;</strong>를 선택한 뒤 <strong>추가</strong>를 누르면 앱처럼 설치됩니다.</li>
            </ol>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
            <p className="font-bold text-stone-900 flex items-center gap-1.5">
              <Download className="h-4 w-4 text-amber-600" />
              안드로이드 / PC (Chrome · Edge)
            </p>
            <ol className="mt-1.5 list-decimal pl-5 space-y-1 text-xs text-stone-600">
              <li>주소창 오른쪽의 <strong>앱 설치 아이콘</strong> 또는 우측 상단 <strong>메뉴(⋮) → 앱 설치 / 홈 화면에 추가</strong>를 눌러주세요.</li>
            </ol>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-amber-600 py-2.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
}
