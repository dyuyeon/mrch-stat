import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BIBLE_BOOKS } from './bible-meta.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public', 'data', 'bible');
const indexPath = path.join(rootDir, 'public', 'data', 'bible-index.json');

const SOURCE_URL = 'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/ko_krv.json';

async function main() {
  const localArg = process.argv.find(a => a.startsWith('--from-file='));
  let rawText;

  if (localArg) {
    const filePath = localArg.slice('--from-file='.length);
    console.log('Reading Bible JSON from local file:', filePath);
    rawText = fs.readFileSync(filePath, 'utf8');
  } else {
    console.log('Downloading Korean KRV Bible JSON from GitHub...');
    const res = await fetch(SOURCE_URL);
    if (!res.ok) throw new Error(`Failed to fetch Bible JSON: ${res.status}`);
    rawText = await res.text();
  }

  const rawBooks = JSON.parse(rawText.replace(/^\uFEFF/, ''));
  if (rawBooks.length !== 66) {
    throw new Error(`Expected 66 books, got ${rawBooks.length}`);
  }

  fs.mkdirSync(outDir, { recursive: true });

  const indexBooks = [];
  let totalChapters = 0;
  let totalVerses = 0;

  for (let i = 0; i < 66; i++) {
    const meta = BIBLE_BOOKS[i];
    const raw = rawBooks[i];
    const chapters = raw.chapters;
    const chapterVerseCounts = chapters.map(ch => ch.length);
    const verseCount = chapterVerseCounts.reduce((a, b) => a + b, 0);

    totalChapters += chapters.length;
    totalVerses += verseCount;

    const bookPayload = {
      id: meta.id,
      name: meta.name,
      short: meta.short,
      testament: meta.testament,
      chapters,
    };

    const filename = `${String(meta.id).padStart(2, '0')}.json`;
    fs.writeFileSync(path.join(outDir, filename), JSON.stringify(bookPayload));

    indexBooks.push({
      id: meta.id,
      name: meta.name,
      short: meta.short,
      testament: meta.testament,
      chapterCount: chapters.length,
      verseCount,
      chapterVerseCounts,
    });
  }

  fs.writeFileSync(
    indexPath,
    JSON.stringify({
      translation: '개역한글판 (1961, 저작권 만료)',
      totalBooks: 66,
      totalChapters,
      totalVerses,
      books: indexBooks,
    })
  );

  console.log(`Built 66 Bible book JSON files (${totalChapters} chapters, ${totalVerses} verses).`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
