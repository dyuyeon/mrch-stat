export type DeptId = 'main' | 'youth' | 'teen';
export type DeptFilter = 'all' | DeptId;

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
  sourceType?: 'live' | 'video';
  refs: ScriptureRef[];
}

export interface ChannelMeta {
  dept: DeptId;
  label: string;
  handle: string;
  url: string;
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
  sermons: Sermon[];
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
  bookId: number;
  chapter: number | null;
  highlightVerse: number | null;
}

export const DEPT_META: Record<
  DeptId,
  { label: string; badgeClass: string }
> = {
  main: {
    label: '본당',
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-200/80',
  },
  youth: {
    label: '청년부',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  },
  teen: {
    label: '중고등부',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
};
