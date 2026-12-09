export type DeptId = 'main' | 'youth' | 'teen';

export type SermonCategory =
  | 'sunday_am'
  | 'sunday_pm'
  | 'dawn'
  | 'wednesday'
  | 'seasonal'
  | 'special'
  | 'youth'
  | 'teen';

export type CategoryFilter = 'all' | 'main_all' | SermonCategory;

export interface ScriptureRef {
  bookId: number;
  chapter: number;
  startVerse: number;
  endVerse: number;
}

export interface Sermon {
  id: string;
  date: string;
  title: string;
  rawTitle: string;
  preacher: string;
  passage: string;
  duration: string;
  dept?: DeptId;
  category?: SermonCategory;
  sourceType?: 'live' | 'video';
  refs: ScriptureRef[];
}

export interface ChannelMeta {
  dept: DeptId;
  label: string;
  handle: string;
  url: string;
}

export interface UnmappedVideo {
  id: string;
  date: string;
  title: string;
  rawTitle: string;
  preacher: string;
  duration: string;
  dept: DeptId;
  category: SermonCategory;
  sourceType?: 'live' | 'video';
}

export interface SermonsDataset {
  updatedAt: string;
  channelHandle: string;
  channelUrl: string;
  channels?: ChannelMeta[];
  totalVideos: number;
  parsedCount: number;
  unparsedCount: number;
  deptCounts?: Record<DeptId, number>;
  categoryCounts?: Partial<Record<SermonCategory, number>>;
  sermons: Sermon[];
  unmappedYouth?: UnmappedVideo[];
}

export interface BibleBookMeta {
  id: number;
  name: string;
  short: string;
  testament: 'OT' | 'NT';
  chapterCount: number;
  verseCount: number;
  chapterVerseCounts: number[];
}

export interface BibleIndex {
  translation: string;
  totalBooks: number;
  totalChapters: number;
  totalVerses: number;
  books: BibleBookMeta[];
}

export interface BibleBookData {
  id: number;
  name: string;
  short: string;
  testament: 'OT' | 'NT';
  chapters: string[][];
}

export type ActivePage = 'stats' | 'bible';

export interface RouteState {
  page: ActivePage;
  bookId: number | null;
  chapter: number | null;
  highlightVerse: number | null;
}

export const CATEGORY_META: Record<
  SermonCategory,
  {
    label: string;
    shortLabel: string;
    pillClass: string;
    iconBoxClass: string;
    activeTabClass: string;
  }
> = {
  sunday_am: {
    label: '주일오전',
    shortLabel: '오전',
    pillClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
    iconBoxClass: 'bg-amber-100 text-amber-700 border-amber-200/80',
    activeTabClass: 'bg-amber-600 text-white border-amber-600',
  },
  sunday_pm: {
    label: '주일오후',
    shortLabel: '오후',
    pillClass: 'bg-orange-50 text-orange-800 border-orange-200/80',
    iconBoxClass: 'bg-orange-100 text-orange-700 border-orange-200/80',
    activeTabClass: 'bg-orange-600 text-white border-orange-600',
  },
  dawn: {
    label: '새벽',
    shortLabel: '새벽',
    pillClass: 'bg-sky-50 text-sky-800 border-sky-200/80',
    iconBoxClass: 'bg-sky-100 text-sky-700 border-sky-200/80',
    activeTabClass: 'bg-sky-600 text-white border-sky-600',
  },
  wednesday: {
    label: '수요',
    shortLabel: '수요',
    pillClass: 'bg-violet-50 text-violet-800 border-violet-200/80',
    iconBoxClass: 'bg-violet-100 text-violet-700 border-violet-200/80',
    activeTabClass: 'bg-violet-600 text-white border-violet-600',
  },
  seasonal: {
    label: '절기',
    shortLabel: '절기',
    pillClass: 'bg-rose-50 text-rose-800 border-rose-200/80',
    iconBoxClass: 'bg-rose-100 text-rose-700 border-rose-200/80',
    activeTabClass: 'bg-rose-600 text-white border-rose-600',
  },
  special: {
    label: '특별',
    shortLabel: '특별',
    pillClass: 'bg-yellow-50 text-yellow-800 border-yellow-300/80',
    iconBoxClass: 'bg-yellow-100 text-yellow-700 border-yellow-300/80',
    activeTabClass: 'bg-yellow-600 text-white border-yellow-600',
  },
  youth: {
    label: '청년부',
    shortLabel: '청년',
    pillClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    iconBoxClass: 'bg-indigo-100 text-indigo-700 border-indigo-200/80',
    activeTabClass: 'bg-indigo-600 text-white border-indigo-600',
  },
  teen: {
    label: '중고등부',
    shortLabel: '중고',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    iconBoxClass: 'bg-emerald-100 text-emerald-700 border-emerald-200/80',
    activeTabClass: 'bg-emerald-600 text-white border-emerald-600',
  },
};
