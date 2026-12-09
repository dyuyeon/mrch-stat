import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BIBLE_BOOKS, BOOK_BY_ID } from './bible-meta.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const bibleIndexPath = path.join(rootDir, 'public', 'data', 'bible-index.json');
const outPath = path.join(rootDir, 'public', 'data', 'sermons.json');

const HANDLE = '명륜교회-k3k';
const CHANNEL_URL = 'https://www.youtube.com/@' + encodeURIComponent(HANDLE) + '/streams';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
};

function extractItem(item) {
  const content = item?.richItemRenderer?.content;
  if (!content) return null;

  if (content.lockupViewModel) {
    const lvm = content.lockupViewModel;
    const videoId = lvm.contentId;
    const title = lvm.metadata?.lockupMetadataViewModel?.title?.content || '';
    const rows = lvm.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows || [];
    const metaTexts = rows.flatMap(r => (r.metadataParts || []).map(p => p.text?.content).filter(Boolean));
    const overlays = lvm.contentImage?.thumbnailViewModel?.overlays || [];
    let duration = '';
    for (const ov of overlays) {
      const badges = ov.thumbnailBottomOverlayViewModel?.badges || [];
      for (const b of badges) {
        if (b.thumbnailBadgeViewModel?.text) duration = b.thumbnailBadgeViewModel.text;
      }
    }
    return { videoId, title, metaTexts, duration };
  }

  if (content.videoRenderer) {
    const vr = content.videoRenderer;
    const videoId = vr.videoId;
    const title = vr.title?.runs?.map(r => r.text).join('') || '';
    const metaTexts = [
      vr.viewCountText?.simpleText,
      vr.publishedTimeText?.simpleText,
    ].filter(Boolean);
    const duration = vr.lengthText?.simpleText || '';
    return { videoId, title, metaTexts, duration };
  }

  return null;
}

function findContinuation(items) {
  for (const item of items) {
    const token = item?.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
    if (token) return token;
  }
  return null;
}

async function fetchAllStreams() {
  console.log(`Fetching YouTube streams from @${HANDLE}...`);
  const res = await fetch(CHANNEL_URL, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching channel`);
  const html = await res.text();
  const initMatch = html.match(/var ytInitialData = ({.+?});<\/script>/);
  if (!initMatch) throw new Error('ytInitialData not found');

  const data = JSON.parse(initMatch[1]);
  const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
  const clientVersion = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || '2.20261206.00.00';

  const tabs = data.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const streamsTab = tabs.find(t => t.tabRenderer?.selected);
  const firstItems = streamsTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

  const videos = [];
  const seen = new Set();

  function collect(list) {
    for (const item of list) {
      const v = extractItem(item);
      if (v && v.videoId && !seen.has(v.videoId)) {
        seen.add(v.videoId);
        videos.push(v);
      }
    }
  }

  collect(firstItems);
  let token = findContinuation(firstItems);
  let page = 1;

  while (token && page < 100) {
    page++;
    const contRes = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${apiKey}`, {
      method: 'POST',
      headers: { ...HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        context: {
          client: { clientName: 'WEB', clientVersion, hl: 'ko', gl: 'KR' },
        },
        continuation: token,
      }),
    });
    if (!contRes.ok) break;
    const contData = await contRes.json();
    const actions = contData.onResponseReceivedActions || [];
    let nextItems = [];
    for (const act of actions) {
      const append = act.appendContinuationItemsAction?.continuationItems;
      if (append) nextItems = nextItems.concat(append);
    }
    if (nextItems.length === 0) break;
    collect(nextItems);
    token = findContinuation(nextItems);
  }

  console.log(`Fetched ${videos.length} streams across ${page} pages.`);
  return videos;
}

// Build alias lookup sorted by length desc
const ALIAS_LIST = [];
for (const book of BIBLE_BOOKS) {
  for (const alias of book.aliases) {
    ALIAS_LIST.push({ alias, bookId: book.id });
  }
}
ALIAS_LIST.sort((a, b) => b.alias.length - a.alias.length);
const ALIAS_MAP = new Map(ALIAS_LIST.map(x => [x.alias, x.bookId]));
const ALIAS_PATTERN = ALIAS_LIST.map(x => x.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

function parseDate(rawTitle) {
  // 2026. 12. 9. or 2022.04.13 or 2021-01-01
  let m = rawTitle.match(/\b(20\d{2})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})\b/);
  if (m) {
    return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
  }
  // YYMMDD at start e.g. 210502
  m = rawTitle.match(/^\s*(\d{2})(\d{2})(\d{2})\b/);
  if (m) {
    const yy = Number(m[1]);
    const mm = Number(m[2]);
    const dd = Number(m[3]);
    if (yy >= 18 && yy <= 35 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `20${m[1]}-${m[2]}-${m[3]}`;
    }
  }
  return '';
}

function parsePreacher(rawTitle) {
  const m = rawTitle.match(/([가-힣]{2,4})\s*(원로목사|위임목사|담임목사|부목사|목사|강도사|전도사|선교사|장로|교수)/);
  if (m) return `${m[1]} ${m[2]}`;
  return '';
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function parseScriptureRefs(rawTitle, bookStatsMap) {
  const refs = [];
  const matchedSpans = [];

  // Match book alias (with optional "강해") followed by chapter/verse specification(s)
  // Book alias must not be preceded by a Hangul syllable
  const bookRegex = new RegExp(`(?<![가-힣])(${ALIAS_PATTERN})(?:\\s*강해)?(?=\\s*\\d)`, 'g');

  let match;
  while ((match = bookRegex.exec(rawTitle)) !== null) {
    const alias = match[1];
    const bookId = ALIAS_MAP.get(alias);
    const stats = bookStatsMap.get(bookId);
    if (!stats) continue;

    const afterStart = match.index + match[0].length;
    const rest = rawTitle.slice(afterStart);

    // Try to consume one or more chapter/verse clauses starting at rest
    // Supported clauses:
    // 1. Multi-chapter colon: 1:1~2:10 or 1:1-2:10
    // 2. Multi-chapter Korean: 1장 1절 ~ 2장 10절
    // 3. Colon chapter:verse: 5:22-33 or 5:22~33 or 5:22
    // 4. Korean chapter + verse: 5장 22-33절 or 5편 10~11절 or 5장 6절
    // 5. Whole chapter: 23편 or 8장 (when NOT followed by verse digits)
    // 6. Single-chapter book verse only: 1-5절 or 6절
    // Plus comma-separated continuations like ", 6장 5-10절" or ", 15-20절" or ", 6:5-10"

    let cursor = 0;
    let currentChapter = null;
    let parsedAny = false;

    while (cursor < rest.length) {
      const sub = rest.slice(cursor);
      // Skip leading separator (comma / whitespace) if we already parsed one clause
      let sepLen = 0;
      if (parsedAny) {
        const sepMatch = sub.match(/^\s*[,·&]\s*/);
        if (!sepMatch) break;
        sepLen = sepMatch[0].length;
      } else {
        const wsMatch = sub.match(/^\s*/);
        sepLen = wsMatch ? wsMatch[0].length : 0;
      }

      const s = sub.slice(sepLen);
      let consumed = 0;

      // Pattern A: Multi-chapter Korean "C1장(편) V1절? [-~] C2장(편) V2절?"
      let m = s.match(/^(\d{1,3})\s*[장편]\s*(\d{1,3})\s*절?\s*[-~–—]\s*(\d{1,3})\s*[장편]\s*(\d{1,3})\s*절?/);
      if (m) {
        const c1 = Number(m[1]), v1 = Number(m[2]), c2 = Number(m[3]), v2 = Number(m[4]);
        if (c1 >= 1 && c1 <= stats.chapterCount && c2 >= c1 && c2 <= stats.chapterCount) {
          for (let c = c1; c <= c2; c++) {
            const maxV = stats.chapterVerseCounts[c - 1];
            const sv = c === c1 ? clamp(v1, 1, maxV) : 1;
            const ev = c === c2 ? clamp(v2, sv, maxV) : maxV;
            refs.push({ bookId, chapter: c, startVerse: sv, endVerse: ev });
          }
          currentChapter = c2;
          consumed = m[0].length;
        }
      }

      // Pattern B: Multi-chapter colon "C1:V1 [-~] C2:V2"
      if (!consumed) {
        m = s.match(/^(\d{1,3})\s*:\s*(\d{1,3})\s*[-~–—]\s*(\d{1,3})\s*:\s*(\d{1,3})/);
        if (m) {
          const c1 = Number(m[1]), v1 = Number(m[2]), c2 = Number(m[3]), v2 = Number(m[4]);
          if (c1 >= 1 && c1 <= stats.chapterCount && c2 >= c1 && c2 <= stats.chapterCount) {
            for (let c = c1; c <= c2; c++) {
              const maxV = stats.chapterVerseCounts[c - 1];
              const sv = c === c1 ? clamp(v1, 1, maxV) : 1;
              const ev = c === c2 ? clamp(v2, sv, maxV) : maxV;
              refs.push({ bookId, chapter: c, startVerse: sv, endVerse: ev });
            }
            currentChapter = c2;
            consumed = m[0].length;
          }
        }
      }

      // Pattern C: Chapter + verse(s) Korean "C장(편) V1 ([-~] V2)? 절?"
      if (!consumed) {
        m = s.match(/^(\d{1,3})\s*[장편]\s*(\d{1,3})(?:\s*[-~–—]\s*(\d{1,3}))?\s*절?/);
        if (m) {
          const c = Number(m[1]), v1 = Number(m[2]), v2 = m[3] ? Number(m[3]) : v1;
          if (c >= 1 && c <= stats.chapterCount) {
            const maxV = stats.chapterVerseCounts[c - 1];
            const sv = clamp(v1, 1, maxV);
            const ev = clamp(Math.max(v1, v2), sv, maxV);
            refs.push({ bookId, chapter: c, startVerse: sv, endVerse: ev });
            currentChapter = c;
            consumed = m[0].length;
          }
        }
      }

      // Pattern D: Chapter:Verse(s) colon "C:V1 ([-~] V2)? 절?"
      if (!consumed) {
        m = s.match(/^(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-~–—]\s*(\d{1,3}))?\s*절?/);
        if (m) {
          const c = Number(m[1]), v1 = Number(m[2]), v2 = m[3] ? Number(m[3]) : v1;
          if (c >= 1 && c <= stats.chapterCount) {
            const maxV = stats.chapterVerseCounts[c - 1];
            const sv = clamp(v1, 1, maxV);
            const ev = clamp(Math.max(v1, v2), sv, maxV);
            refs.push({ bookId, chapter: c, startVerse: sv, endVerse: ev });
            currentChapter = c;
            consumed = m[0].length;
          }
        }
      }

      // Pattern E: Whole chapter range "C1[-~]C2장(편)" or single whole chapter "C장(편)"
      if (!consumed) {
        m = s.match(/^(\d{1,3})(?:\s*[-~–—]\s*(\d{1,3}))?\s*[장편]/);
        if (m) {
          const c1 = Number(m[1]), c2 = m[2] ? Number(m[2]) : c1;
          if (c1 >= 1 && c1 <= stats.chapterCount && c2 >= c1 && c2 <= stats.chapterCount) {
            for (let c = c1; c <= c2; c++) {
              refs.push({ bookId, chapter: c, startVerse: 1, endVerse: stats.chapterVerseCounts[c - 1] });
            }
            currentChapter = c2;
            consumed = m[0].length;
          }
        }
      }

      // Pattern F: Single-chapter book verses ("유다서 1-5절") OR verse continuation after comma (", 15-20절")
      if (!consumed && (currentChapter !== null || stats.chapterCount === 1)) {
        m = s.match(/^(\d{1,3})(?:\s*[-~–—]\s*(\d{1,3}))?\s*절?/);
        if (m && (currentChapter !== null || m[0].includes('절'))) {
          const c = currentChapter ?? 1;
          const v1 = Number(m[1]), v2 = m[2] ? Number(m[2]) : v1;
          const maxV = stats.chapterVerseCounts[c - 1];
          if (v1 >= 1 && v1 <= maxV) {
            const sv = clamp(v1, 1, maxV);
            const ev = clamp(Math.max(v1, v2), sv, maxV);
            refs.push({ bookId, chapter: c, startVerse: sv, endVerse: ev });
            currentChapter = c;
            consumed = m[0].length;
          }
        }
      }

      if (consumed > 0) {
        cursor += sepLen + consumed;
        parsedAny = true;
      } else {
        break;
      }
    }

    if (parsedAny) {
      const spanEnd = afterStart + cursor;
      matchedSpans.push({
        start: match.index,
        end: spanEnd,
        text: rawTitle.slice(match.index, spanEnd).trim(),
      });
      bookRegex.lastIndex = spanEnd;
    }
  }

  // Deduplicate identical refs
  const uniqueRefs = [];
  const seenKey = new Set();
  for (const r of refs) {
    const key = `${r.bookId}:${r.chapter}:${r.startVerse}-${r.endVerse}`;
    if (!seenKey.has(key)) {
      seenKey.add(key);
      uniqueRefs.push(r);
    }
  }

  return { refs: uniqueRefs, matchedSpans };
}

function formatPassageText(refs) {
  if (refs.length === 0) return '';
  // Group consecutive refs of same book
  const parts = [];
  let prevBookId = null;
  for (const r of refs) {
    const book = BOOK_BY_ID.get(r.bookId);
    const unit = r.bookId === 19 ? '편' : '장';
    const versePart = r.startVerse === r.endVerse ? `${r.startVerse}절` : `${r.startVerse}-${r.endVerse}절`;
    if (r.bookId === prevBookId) {
      parts.push(`${r.chapter}${unit} ${versePart}`);
    } else {
      parts.push(`${book.name} ${r.chapter}${unit} ${versePart}`);
    }
    prevBookId = r.bookId;
  }
  return parts.join(', ');
}

function extractCleanTitle(rawTitle, dateStr, preacher, matchedSpans) {
  // 1. Prefer quoted title 『...』, 「...」, "..."
  const quoted = rawTitle.match(/[『「"]([^』」"]+)[』」"]/);
  if (quoted && quoted[1].trim().length >= 2) {
    return quoted[1].trim();
  }

  // 2. Old format: "210502 박세덕 목사(모세의 사명과 여호수아의 사명(오전 예배),출 17:14-16)"
  const parenOld = rawTitle.match(/^\d{6}\s+[가-힣]{2,4}\s*(?:목사|강도사|전도사)\s*\((.+)\)\s*$/);
  if (parenOld) {
    let inner = parenOld[1];
    // Remove trailing ",출 17:14-16"
    inner = inner.replace(/,\s*[^,]+$/, '').trim();
    if (inner.length >= 2) return inner;
  }

  // 3. Strip matched scripture spans, date, preacher
  let t = rawTitle;
  // Remove spans from right to left
  const sortedSpans = [...matchedSpans].sort((a, b) => b.start - a.start);
  for (const sp of sortedSpans) {
    t = t.slice(0, sp.start) + ' ' + t.slice(sp.end);
  }
  if (preacher) {
    t = t.replace(preacher, '');
  }
  t = t
    .replace(/\b20\d{2}\s*[.\-/]\s*\d{1,2}\s*[.\-/]\s*\d{1,2}\.?\b/g, '')
    .replace(/^\s*\d{6}\b/, '')
    .replace(/\(\s*\)/g, '')
    .replace(/^[\s.,·\-/|()]+|[\s.,·\-/|()]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return t || rawTitle;
}

async function main() {
  if (!fs.existsSync(bibleIndexPath)) {
    throw new Error('bible-index.json not found. Run `npm run build:bible` first.');
  }
  const bibleIndex = JSON.parse(fs.readFileSync(bibleIndexPath, 'utf8'));
  const bookStatsMap = new Map(bibleIndex.books.map(b => [b.id, b]));

  const fromFileArg = process.argv.find(a => a.startsWith('--from-file='));
  let rawVideos;
  if (fromFileArg) {
    const p = fromFileArg.slice('--from-file='.length);
    console.log('Loading raw streams from file:', p);
    rawVideos = JSON.parse(fs.readFileSync(p, 'utf8'));
  } else {
    rawVideos = await fetchAllStreams();
  }

  const sermons = [];
  const unparsed = [];

  for (const v of rawVideos) {
    const rawTitle = (v.title || '').trim();
    const date = parseDate(rawTitle);
    const preacher = parsePreacher(rawTitle);
    const { refs, matchedSpans } = parseScriptureRefs(rawTitle, bookStatsMap);

    if (refs.length > 0) {
      const title = extractCleanTitle(rawTitle, date, preacher, matchedSpans);
      const passage = formatPassageText(refs);
      sermons.push({
        id: v.videoId,
        date,
        title,
        rawTitle,
        preacher: preacher || '명륜교회',
        passage,
        duration: v.duration || '',
        refs,
      });
    } else {
      unparsed.push({ id: v.videoId, rawTitle });
    }
  }

  // Sort by date desc (fallback to original order)
  sermons.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const payload = {
    updatedAt: new Date().toISOString(),
    channelHandle: `@${HANDLE}`,
    channelUrl: `https://www.youtube.com/@${HANDLE}/streams`,
    totalVideos: rawVideos.length,
    parsedCount: sermons.length,
    unparsedCount: unparsed.length,
    sermons,
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload));

  console.log(`Parsed ${sermons.length} / ${rawVideos.length} streams with scripture references (${unparsed.length} without scripture refs).`);
  console.log(`Saved to ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);

  if (process.argv.includes('--debug-unparsed')) {
    console.log('\n--- Sample unparsed titles (first 40) ---');
    for (const u of unparsed.slice(0, 40)) {
      console.log(' ', u.rawTitle);
    }
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
