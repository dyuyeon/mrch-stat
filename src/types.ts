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
  refs: ScriptureRef[];
}

export interface SermonsDataset {
  updatedAt: string;
  channelHandle: string;
  channelUrl: string;
  totalVideos: number;
  parsedCount: number;
  unparsedCount: number;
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
