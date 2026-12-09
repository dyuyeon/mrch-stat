import { useEffect, useMemo, useState } from 'react';
import type { BibleIndex, CategoryFilter, Sermon, SermonsDataset } from '../types';

export interface BookAggregate {
  bookId: number;
  sermonIds: Set<string>;
  sermons: Sermon[];
  /** chapter (1-indexed) -> array of unique sermons covering that chapter */
  chapterSermons: Map<number, Sermon[]>;
  /** `${chapter}:${verse}` -> array of unique sermons covering that verse */
  verseSermons: Map<string, Sermon[]>;
}

export function useArchiveData(categoryFilter: CategoryFilter) {
  const [bibleIndex, setBibleIndex] = useState<BibleIndex | null>(null);
  const [sermonsData, setSermonsData] = useState<SermonsDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const base = import.meta.env.BASE_URL || './';
        const [bRes, sRes] = await Promise.all([
          fetch(`${base}data/bible-index.json`),
          fetch(`${base}data/sermons.json`),
        ]);
        if (!bRes.ok || !sRes.ok) {
          throw new Error('데이터 파일을 불러오는 데 실패했습니다.');
        }
        const [bJson, sJson] = await Promise.all([bRes.json(), sRes.json()]);
        if (!cancelled) {
          setBibleIndex(bJson);
          setSermonsData(sJson);
          setLoading(false);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : '알 수 없는 오류가 발생했습니다.');
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const aggregates = useMemo(() => {
    const byBook = new Map<number, BookAggregate>();
    if (!bibleIndex || !sermonsData) {
      return {
        byBook,
        filteredSermons: [] as Sermon[],
        filteredTotalSermons: 0,
        coveredBooks: 0,
        coveredVerses: 0,
        preacherCount: 0,
        maxBookSermons: 1,
      };
    }

    for (const book of bibleIndex.books) {
      byBook.set(book.id, {
        bookId: book.id,
        sermonIds: new Set(),
        sermons: [],
        chapterSermons: new Map(),
        verseSermons: new Map(),
      });
    }

    const preachers = new Set<string>();
    const filteredSermons: Sermon[] = [];
    let filteredTotalSermons = 0;

    for (const sermon of sermonsData.sermons) {
      const dept = sermon.dept ?? 'main';
      const cat = sermon.category ?? (dept === 'youth' ? 'youth' : dept === 'teen' ? 'teen' : 'sunday_am');

      if (categoryFilter === 'main_all') {
        if (dept !== 'main') continue;
      } else if (categoryFilter !== 'all') {
        if (cat !== categoryFilter) continue;
      }

      filteredTotalSermons++;
      filteredSermons.push(sermon);

      if (sermon.preacher) {
        preachers.add(sermon.preacher);
      }

      const addedToBook = new Set<number>();
      const addedToChapter = new Set<string>();
      const addedToVerse = new Set<string>();

      for (const ref of sermon.refs) {
        const agg = byBook.get(ref.bookId);
        if (!agg) continue;

        if (!addedToBook.has(ref.bookId)) {
          addedToBook.add(ref.bookId);
          agg.sermonIds.add(sermon.id);
          agg.sermons.push(sermon);
        }

        const chapKey = `${ref.bookId}:${ref.chapter}`;
        if (!addedToChapter.has(chapKey)) {
          addedToChapter.add(chapKey);
          let list = agg.chapterSermons.get(ref.chapter);
          if (!list) {
            list = [];
            agg.chapterSermons.set(ref.chapter, list);
          }
          list.push(sermon);
        }

        for (let v = ref.startVerse; v <= ref.endVerse; v++) {
          const vKey = `${ref.chapter}:${v}`;
          const globalVKey = `${ref.bookId}:${vKey}`;
          if (!addedToVerse.has(globalVKey)) {
            addedToVerse.add(globalVKey);
            let vList = agg.verseSermons.get(vKey);
            if (!vList) {
              vList = [];
              agg.verseSermons.set(vKey, vList);
            }
            vList.push(sermon);
          }
        }
      }
    }

    let coveredBooks = 0;
    let coveredVerses = 0;
    let maxBookSermons = 1;

    for (const agg of byBook.values()) {
      if (agg.sermons.length > 0) coveredBooks++;
      if (agg.sermons.length > maxBookSermons) maxBookSermons = agg.sermons.length;
      coveredVerses += agg.verseSermons.size;
    }

    return {
      byBook,
      filteredSermons,
      filteredTotalSermons,
      coveredBooks,
      coveredVerses,
      preacherCount: preachers.size,
      maxBookSermons,
    };
  }, [bibleIndex, sermonsData, categoryFilter]);

  return { bibleIndex, sermonsData, aggregates, loading, error };
}
