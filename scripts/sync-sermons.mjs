import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BIBLE_BOOKS, BOOK_BY_ID } from './bible-meta.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const bibleIndexPath = path.join(rootDir, 'public', 'data', 'bible-index.json');
const outPath = path.join(rootDir, 'public', 'data', 'sermons.json');
const overridesCsvPath = path.join(rootDir, 'data', 'youth-overrides.csv');

const CHANNELS = [
  {
    dept: 'main',
    deptLabel: '본당',
    handle: '명륜교회-k3k',
    url: 'https://www.youtube.com/@명륜교회-k3k',
    tabs: ['streams', 'videos'],
  },
  {
    dept: 'youth',
    deptLabel: '청년부',
    handle: '명륜교회제1청년',
    url: 'https://www.youtube.com/@명륜교회제1청년',
    tabs: ['streams', 'videos'],
  },
  {
    dept: 'teen',
    deptLabel: '중고등부',
    handle: '명륜교회중고등부',
    url: 'https://www.youtube.com/@명륜교회중고등부',
    tabs: ['streams', 'videos'],
  },
];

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
    const overlays = lvm.contentImage?.thumbnailViewModel?.overlays || [];
    let duration = '';
    for (const ov of overlays) {
      const badges = ov.thumbnailBottomOverlayViewModel?.badges || [];
      for (const b of badges) {
        if (b.thumbnailBadgeViewModel?.text) duration = b.thumbnailBadgeViewModel.text;
      }
    }
    return { videoId, title, duration };
  }

  if (content.videoRenderer) {
    const vr = content.videoRenderer;
    const videoId = vr.videoId;
    const title = vr.title?.runs?.map(r => r.text).join('') || '';
    const duration = vr.lengthText?.simpleText || '';
    return { videoId, title, duration };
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

let cachedApiKey = null;
let cachedClientVersion = '2.20261206.00.00';

async function fetchChannelTab(handle, tab) {
  const url = `https://www.youtube.com/@${encodeURIComponent(handle)}/${tab}`;
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) return [];
  const html = await res.text();
  const initMatch = html.match(/var ytInitialData = ({.+?});<\/script>/);
  if (!initMatch) return [];

  const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
  const clientVersion = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1];
  if (apiKey) cachedApiKey = apiKey;
  if (clientVersion) cachedClientVersion = clientVersion;

  const data = JSON.parse(initMatch[1]);
  const tabs = data.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const selectedTab = tabs.find(t => t.tabRenderer?.selected);
  const selectedTitle = selectedTab?.tabRenderer?.title || '';
  // Guard: if a channel has no /videos or /streams tab, YouTube redirects to "홈"
  if (selectedTitle === '홈' || selectedTitle === 'Home') {
    return [];
  }

  const firstItems = selectedTab?.tabRenderer?.content?.richGridRenderer?.contents || [];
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
    const contRes = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${cachedApiKey}`, {
      method: 'POST',
      headers: { ...HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        context: {
          client: { clientName: 'WEB', clientVersion: cachedClientVersion, hl: 'ko', gl: 'KR' },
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

  return videos;
}

async function fetchVideoDetails(videoId) {
  if (!cachedApiKey) return null;
  try {
    const res = await fetch(`https://www.youtube.com/youtubei/v1/player?key=${cachedApiKey}`, {
      method: 'POST',
      headers: { ...HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB', clientVersion: cachedClientVersion, hl: 'ko', gl: 'KR' } },
        videoId,
      }),
    });
    if (!res.ok) return null;
    const pr = await res.json();
    const vd = pr.videoDetails || {};
    const mf = pr.microformat?.playerMicroformatRenderer || {};
    const rawDate = mf.publishDate || mf.uploadDate || '';
    let publishDate = '';
    if (rawDate) {
      const d = new Date(rawDate);
      if (!Number.isNaN(d.getTime())) {
        // Convert to KST (UTC+9)
        const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
        publishDate = kst.toISOString().slice(0, 10);
      }
    }
    return {
      description: vd.shortDescription || '',
      publishDate,
    };
  } catch {
    return null;
  }
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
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

function parseDate(text) {
  // 2026년 12월 6일
  let m = text.match(/(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (m) {
    return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
  }
  // 2026. 12. 9. or 2022.04.13 or 2021-01-01
  m = text.match(/\b(20\d{2})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})\b/);
  if (m) {
    return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
  }
  // YYMMDD at start e.g. 210502
  m = text.match(/^\s*(\d{2})(\d{2})(\d{2})\b/);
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

function parsePreacher(text) {
  // Explicit label in description: "설교자 : 김현우 목사" or "설교 : ..." or "말씀 : ..."
  const labeled = text.match(/(?:설교자|설교|강사|전하는\s*이)\s*[:：]\s*([^\n]+)/);
  if (labeled) {
    const val = labeled[1].trim();
    const pm = val.match(/([가-힣]{2,4})\s*(원로목사|위임목사|담임목사|부목사|목사|강도사|전도사|선교사|장로|교수)/);
    if (pm) return `${pm[1]} ${pm[2]}`;
    if (val.length >= 2 && val.length <= 20) return val;
  }
  const m = text.match(/([가-힣]{2,4})\s*(원로목사|위임목사|담임목사|부목사|목사|강도사|전도사|선교사|장로|교수)/);
  if (m) return `${m[1]} ${m[2]}`;
  return '';
}

function parseLabeledField(desc, labels) {
  if (!desc) return '';
  const pattern = new RegExp(`(?:^|\\n)\\s*(?:${labels.join('|')})\\s*[:：]\\s*([^\\n]+)`, 'i');
  const m = desc.match(pattern);
  return m ? m[1].trim() : '';
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function parseScriptureRefs(text, bookStatsMap) {
  const refs = [];
  const matchedSpans = [];
  if (!text) return { refs, matchedSpans };

  const bookRegex = new RegExp(`(?<![가-힣])(${ALIAS_PATTERN})(?:\\s*강해)?(?=\\s*\\d)`, 'g');

  let match;
  while ((match = bookRegex.exec(text)) !== null) {
    const alias = match[1];
    const bookId = ALIAS_MAP.get(alias);
    const stats = bookStatsMap.get(bookId);
    if (!stats) continue;

    const afterStart = match.index + match[0].length;
    const rest = text.slice(afterStart);

    let cursor = 0;
    let currentChapter = null;
    let parsedAny = false;

    while (cursor < rest.length) {
      const sub = rest.slice(cursor);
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

      // Pattern F: Single-chapter book verses OR verse continuation after comma (", 14절", ", 12~17절")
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
        text: text.slice(match.index, spanEnd).trim(),
      });
      bookRegex.lastIndex = spanEnd;
    }
  }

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

function extractCleanTitle(rawTitle, preacher, matchedSpans, descTitle) {
  if (descTitle && descTitle.length >= 2) {
    return descTitle.replace(/^[『「"']|[』」"']$/g, '').trim();
  }

  const quoted = rawTitle.match(/[『「"“]([^』」"”]+)[』」"”]/);
  if (quoted && quoted[1].trim().length >= 2) {
    return quoted[1].trim();
  }

  const parenOld = rawTitle.match(/^\d{6}\s+[가-힣]{2,4}\s*(?:목사|강도사|전도사)\s*\((.+)\)\s*$/);
  if (parenOld) {
    const inner = parenOld[1].replace(/,\s*[^,]+$/, '').trim();
    if (inner.length >= 2) return inner;
  }

  let t = rawTitle;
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

const SPECIAL_RE = /특별|특강|사경회|부흥|수련회|세미나|임직|장립|안수|취임|은퇴|창립|헌신예배|연합예배|구역장|구역예배/;
const SEASONAL_RE = /성탄|크리스마스|부활절|부활주일|추수감사|맥추감사|송구영신|신년|고난\s*주간|종려주일|성금요|성령강림|종교개혁/;

function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function loadYouthOverrides() {
  const map = new Map();
  if (!fs.existsSync(overridesCsvPath)) return map;
  const raw = fs.readFileSync(overridesCsvPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length <= 1) return map;
  const headers = parseCsvLine(lines[0]).map(h => h.trim());
  const idxId = headers.indexOf('videoId');
  const idxPassage = headers.indexOf('passage');
  const idxTitle = headers.indexOf('title');
  const idxPreacher = headers.indexOf('preacher');
  const idxDate = headers.indexOf('date');
  if (idxId === -1 || idxPassage === -1) return map;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const id = (cols[idxId] || '').trim();
    const passage = (cols[idxPassage] || '').trim();
    if (!id || !passage) continue;
    map.set(id, {
      passage,
      title: idxTitle >= 0 ? (cols[idxTitle] || '').trim() : '',
      preacher: idxPreacher >= 0 ? (cols[idxPreacher] || '').trim() : '',
      date: idxDate >= 0 ? (cols[idxDate] || '').trim() : '',
    });
  }
  return map;
}

function applyYouthOverrides(sermons, unmappedYouth, bookStatsMap) {
  const overrides = loadYouthOverrides();
  if (overrides.size === 0) return { sermons, unmappedYouth };

  // Also update already-present sermons if their CSV override was edited
  let updated = 0;
  for (const s of sermons) {
    const ov = overrides.get(s.id);
    if (!ov) continue;
    const { refs } = parseScriptureRefs(ov.passage, bookStatsMap);
    if (refs.length === 0) continue;
    s.refs = refs;
    s.passage = formatPassageText(refs);
    if (ov.title) s.title = ov.title;
    if (ov.preacher) s.preacher = normalizePreacher(ov.preacher, 'youth');
    if (ov.date) s.date = ov.date;
    updated++;
  }

  const existingIds = new Set(sermons.map(s => s.id));
  const remainingUnmapped = [];
  let promoted = 0;

  for (const v of unmappedYouth || []) {
    const ov = overrides.get(v.id);
    if (!ov) {
      remainingUnmapped.push(v);
      continue;
    }
    const { refs } = parseScriptureRefs(ov.passage, bookStatsMap);
    if (refs.length === 0) {
      remainingUnmapped.push(v);
      continue;
    }
    if (!existingIds.has(v.id)) {
      sermons.push({
        id: v.id,
        date: ov.date || v.date || '',
        title: ov.title || v.title || v.rawTitle,
        rawTitle: v.rawTitle,
        preacher: normalizePreacher(ov.preacher || v.preacher, 'youth'),
        passage: formatPassageText(refs),
        duration: v.duration || '',
        dept: 'youth',
        category: 'youth',
        sourceType: v.sourceType || 'live',
        refs,
      });
      existingIds.add(v.id);
      promoted++;
    }
  }

  if (promoted > 0) {
    console.log(`Applied ${promoted} youth overrides from data/youth-overrides.csv`);
  }
  return { sermons, unmappedYouth: remainingUnmapped };
}

const PREACHER_ALIASES = {
  '명륜교회 청년부': '김광원 목사',
  '김광호 목사': '김광원 목사',
  '명륜교회 중고등부': '김현우 목사',
  '김현우 강도사': '김현우 목사',
  '조홍창 강도사': '조홍창 목사',
  '명륜교회 장로': '채희근 목사',
};

function normalizePreacher(preacher, dept) {
  const p = (preacher || '').trim();
  if (!p || p === '명륜교회') {
    if (dept === 'youth') return '김광원 목사';
    if (dept === 'teen') return '김현우 목사';
    return '박세덕 목사';
  }
  return PREACHER_ALIASES[p] ?? p;
}

function classifyCategories(sermons) {
  // Group main-dept sermons by date while preserving relative order (newest first)
  const mainByDate = new Map();
  for (const s of sermons) {
    s.preacher = normalizePreacher(s.preacher, s.dept);
    if (s.dept === 'youth') {
      s.category = 'youth';
    } else if (s.dept === 'teen') {
      s.category = 'teen';
    } else {
      const key = s.date || 'unknown';
      if (!mainByDate.has(key)) mainByDate.set(key, []);
      mainByDate.get(key).push(s);
    }
  }

  for (const [date, list] of mainByDate.entries()) {
    const dow = date !== 'unknown' ? new Date(date + 'T12:00:00+09:00').getDay() : -1;
    const mmdd = date.slice(5);
    const remaining = [];

    for (const s of list) {
      const t = s.rawTitle || s.title || '';
      if (SPECIAL_RE.test(t)) s.category = 'special';
      else if (SEASONAL_RE.test(t) || mmdd === '12-25' || mmdd === '01-01') s.category = 'seasonal';
      else if (/수요/.test(t)) s.category = 'wednesday';
      else if (/새벽/.test(t)) s.category = 'dawn';
      else if (/오후|공과/.test(t)) s.category = 'sunday_pm';
      else if (/오전/.test(t)) s.category = 'sunday_am';
      else remaining.push(s);
    }

    for (let i = 0; i < remaining.length; i++) {
      const s = remaining[i];
      const t = s.rawTitle || s.title || '';
      if (dow === 0) {
        if (remaining.length >= 3) {
          if (i === 0) s.category = 'sunday_pm';
          else if (i === remaining.length - 1) s.category = 'dawn';
          else s.category = 'sunday_am';
        } else if (remaining.length === 2) {
          s.category = i === 0 ? 'sunday_pm' : 'sunday_am';
        } else {
          s.category = 'sunday_am';
        }
      } else if (dow === 3) {
        if (remaining.length >= 2) {
          s.category = i === 0 ? 'wednesday' : 'dawn';
        } else {
          s.category = /강해/.test(t) ? 'dawn' : 'wednesday';
        }
      } else {
        s.category = 'dawn';
      }
    }
  }
}

async function main() {
  if (process.argv.includes('--reclassify-existing') && fs.existsSync(outPath)) {
    const bibleIndex = JSON.parse(fs.readFileSync(bibleIndexPath, 'utf8'));
    const bookStatsMap = new Map(bibleIndex.books.map(b => [b.id, b]));
    const data = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    const applied = applyYouthOverrides(data.sermons, data.unmappedYouth || [], bookStatsMap);
    data.sermons = applied.sermons;
    delete data.unmappedYouth;
    data.sermons.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    classifyCategories(data.sermons);
    const deptCounts = { main: 0, youth: 0, teen: 0 };
    const categoryCounts = {};
    for (const s of data.sermons) {
      deptCounts[s.dept] = (deptCounts[s.dept] || 0) + 1;
      categoryCounts[s.category] = (categoryCounts[s.category] || 0) + 1;
    }
    data.parsedCount = data.sermons.length;
    data.deptCounts = deptCounts;
    data.categoryCounts = categoryCounts;
    fs.writeFileSync(outPath, JSON.stringify(data));
    console.log('Reclassified existing sermons & normalized preachers:', categoryCounts);
    return;
  }

  if (!fs.existsSync(bibleIndexPath)) {
    throw new Error('bible-index.json not found. Run `npm run build:bible` first.');
  }
  const bibleIndex = JSON.parse(fs.readFileSync(bibleIndexPath, 'utf8'));
  const bookStatsMap = new Map(bibleIndex.books.map(b => [b.id, b]));

  // Load existing sermons.json as cache so weekly runs don't re-fetch old descriptions
  const existingById = new Map();
  const refreshAll = process.argv.includes('--refresh-all');
  if (!refreshAll && fs.existsSync(outPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(outPath, 'utf8'));
      for (const s of prev.sermons || []) {
        if (s.id && s.dept) existingById.set(s.id, s);
      }
      console.log(`Loaded ${existingById.size} cached sermons from previous run.`);
    } catch {
      // ignore
    }
  }

  const allRaw = [];
  const seenVideoIds = new Set();

  for (const ch of CHANNELS) {
    for (const tab of ch.tabs) {
      const sourceType = tab === 'streams' ? 'live' : 'video';
      console.log(`Fetching @${ch.handle}/${tab} (${ch.deptLabel} ${sourceType})...`);
      const list = await fetchChannelTab(ch.handle, tab);
      let added = 0;
      for (const v of list) {
        if (!v.videoId || seenVideoIds.has(v.videoId)) continue;
        seenVideoIds.add(v.videoId);
        allRaw.push({
          ...v,
          dept: ch.dept,
          deptLabel: ch.deptLabel,
          sourceType,
        });
        added++;
      }
      console.log(`  -> ${list.length} found (${added} new unique)`);
    }
  }

  // First pass: check which videos need description fetch
  // (videos not in cache whose title doesn't already parse scripture refs, OR youth/teen videos where title/preacher is in description)
  const needsDetail = [];
  const prelim = [];

  for (const v of allRaw) {
    const cached = existingById.get(v.videoId);
    if (cached && cached.dept === v.dept) {
      prelim.push({ v, cached });
      continue;
    }

    const rawTitle = (v.title || '').trim();
    const titleParse = parseScriptureRefs(rawTitle, bookStatsMap);
    const shouldFetchDesc = titleParse.refs.length === 0 || v.dept !== 'main';
    const entry = { v, titleParse, detail: null };
    prelim.push(entry);
    if (shouldFetchDesc) {
      needsDetail.push(entry);
    }
  }

  if (needsDetail.length > 0) {
    console.log(`Fetching descriptions for ${needsDetail.length} videos (concurrency 8)...`);
    let done = 0;
    await runPool(needsDetail, 8, async entry => {
      entry.detail = await fetchVideoDetails(entry.v.videoId);
      done++;
      if (done % 50 === 0 || done === needsDetail.length) {
        console.log(`  descriptions: ${done} / ${needsDetail.length}`);
      }
    });
  }

  const sermons = [];
  const unmappedYouth = [];
  let unparsedCount = 0;

  for (const entry of prelim) {
    if (entry.cached) {
      sermons.push(entry.cached);
      continue;
    }

    const { v, titleParse, detail } = entry;
    const rawTitle = (v.title || '').trim();
    const desc = detail?.description || '';

    const descPassageLine = parseLabeledField(desc, ['본문', '성경본문', '말씀본문', '성경']);
    const descTitleLine = parseLabeledField(desc, ['제목', '설교제목', '말씀제목']);

    // Prefer refs from title first; if none, try labeled passage line; if none, try full description
    let refs = titleParse.refs;
    let matchedSpans = titleParse.matchedSpans;

    if (refs.length === 0 && descPassageLine) {
      const p = parseScriptureRefs(descPassageLine, bookStatsMap);
      refs = p.refs;
    }
    if (refs.length === 0 && desc) {
      const p = parseScriptureRefs(desc, bookStatsMap);
      refs = p.refs;
    }

    if (refs.length === 0) {
      unparsedCount++;
      if (v.dept === 'youth') {
        const fallbackDate = parseDate(rawTitle) || parseDate(desc) || detail?.publishDate || '';
        unmappedYouth.push({
          id: v.videoId,
          date: fallbackDate,
          title: descTitleLine || rawTitle,
          rawTitle,
          preacher: normalizePreacher(parsePreacher(rawTitle) || parsePreacher(desc), 'youth'),
          duration: v.duration || '',
          dept: 'youth',
          category: 'youth',
          sourceType: v.sourceType,
        });
      }
      continue;
    }

    const date = parseDate(rawTitle) || parseDate(desc) || detail?.publishDate || '';
    const preacher = normalizePreacher(parsePreacher(rawTitle) || parsePreacher(desc), v.dept);
    const title = extractCleanTitle(rawTitle, preacher, matchedSpans, descTitleLine);
    const passage = formatPassageText(refs);

    sermons.push({
      id: v.videoId,
      date,
      title,
      rawTitle,
      preacher,
      passage,
      duration: v.duration || '',
      dept: v.dept,
      sourceType: v.sourceType,
      refs,
    });
  }

  const applied = applyYouthOverrides(sermons, unmappedYouth, bookStatsMap);
  const finalSermons = applied.sermons;

  finalSermons.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  classifyCategories(finalSermons);

  const deptCounts = { main: 0, youth: 0, teen: 0 };
  const categoryCounts = {};
  for (const s of finalSermons) {
    deptCounts[s.dept] = (deptCounts[s.dept] || 0) + 1;
    categoryCounts[s.category] = (categoryCounts[s.category] || 0) + 1;
  }

  const payload = {
    updatedAt: new Date().toISOString(),
    channelHandle: '@명륜교회-k3k',
    channelUrl: 'https://www.youtube.com/@명륜교회-k3k',
    channels: CHANNELS.map(c => ({
      dept: c.dept,
      label: c.deptLabel,
      handle: `@${c.handle}`,
      url: c.url,
    })),
    totalVideos: allRaw.length,
    parsedCount: finalSermons.length,
    unparsedCount: Math.max(0, allRaw.length - finalSermons.length),
    deptCounts,
    categoryCounts,
    sermons: finalSermons,
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload));

  console.log(`\nDone! Parsed ${sermons.length} / ${allRaw.length} total videos (${unparsedCount} without scripture refs).`);
  console.log('By department:', deptCounts);
  console.log(`Saved to ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
