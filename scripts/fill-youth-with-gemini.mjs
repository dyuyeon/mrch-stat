import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const csvPath = path.join(rootDir, 'data', 'youth-overrides.csv');
const envPath = path.join(rootDir, '.env');

function loadEnvFile() {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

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

function escCsv(val) {
  const s = String(val ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function loadCsvRows() {
  const raw = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter(l => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]).map(h => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = (cols[idx] ?? '').trim();
    });
    rows.push(obj);
  }
  return { headers, rows };
}

function saveCsvRows(headers, rows) {
  const lines = [
    headers.join(','),
    ...rows.map(r => headers.map(h => escCsv(r[h])).join(',')),
  ];
  fs.writeFileSync(csvPath, '\uFEFF' + lines.join('\n') + '\n', 'utf8');
}

const PROMPT = `이 영상은 한국 명륜교회 청년부 주일 예배 실황입니다.
영상의 음성과 화면(자막/PPT 슬라이드)을 확인하여, 설교자가 봉독하고 설교하는 **주 성경 본문**과 **설교 제목**, **설교자**를 정확히 추출해주세요.

규칙:
1. passage: 반드시 한국어 성경 책 이름 + 장/절 형식으로 적으세요. (예: "마태복음 11장 20-24절", "시편 23편 1-6절"). 여러 본문이면 쉼표로 구분하세요. 설교가 없는 영상이거나 도저히 파악 불가하면 빈 문자열("")로 두세요.
2. title: 화면이나 설교 도입부에 나오는 설교 제목을 적으세요. 명확한 제목이 없으면 설교 핵심 내용을 간결한 한국어 제목(15자 이내)으로 요약하세요.
3. preacher: 설교자 이름이 나오면 "OOO 목사" 또는 "OOO 강도사" 형식으로 적고, 확인되지 않으면 "김광원 목사"로 적으세요.
4. confidence: "high" | "medium" | "low" 중 하나.

반드시 아래 JSON 형식으로만 답하세요:
{"passage": "...", "title": "...", "preacher": "...", "confidence": "high"}`;

async function analyzeVideoWithGemini(apiKey, videoUrl, model) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [
      {
        parts: [
          {
            fileData: {
              fileUri: videoUrl,
            },
            videoMetadata: {
              startOffset: '300s',
              endOffset: '2700s',
              fps: 0.1,
            },
          },
          { text: PROMPT },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  };

  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (res.status === 429 || res.status >= 500) {
      const waitMs = attempt * 15000;
      console.warn(`  HTTP ${res.status}, retrying in ${waitMs / 1000}s...`);
      await new Promise(r => setTimeout(r, waitMs));
      continue;
    }

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 300)}`);
    }

    const json = await res.json();
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = text.replace(/^```json\s*|\s*```$/g, '').trim();
    return JSON.parse(cleaned);
  }
  throw new Error('Max retries exceeded');
}

async function main() {
  loadEnvFile();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_google_ai_studio_api_key_here') {
    console.error('ERROR: GEMINI_API_KEY가 설정되지 않았습니다.');
    console.error('프로젝트 루트의 .env 파일에 GEMINI_API_KEY=... 를 입력해주세요.');
    process.exit(1);
  }

  const limitArg = process.argv.find(a => a.startsWith('--limit='));
  const delayArg = process.argv.find(a => a.startsWith('--delay='));
  const modelArg = process.argv.find(a => a.startsWith('--model='));
  const concArg = process.argv.find(a => a.startsWith('--concurrency='));
  const limit = limitArg ? Number(limitArg.slice('--limit='.length)) : Infinity;
  const delayMs = delayArg ? Number(delayArg.slice('--delay='.length)) : 1500;
  const model = modelArg ? modelArg.slice('--model='.length) : 'gemini-3.5-flash-lite';
  const concurrency = concArg ? Math.max(1, Number(concArg.slice('--concurrency='.length))) : 3;

  const { headers, rows } = loadCsvRows();
  const pending = rows.filter(r => !r.passage);
  console.log(`Total CSV rows: ${rows.length} | Already filled: ${rows.length - pending.length} | Remaining: ${pending.length}`);

  const targets = pending.slice(0, limit);
  let success = 0;
  let skipped = 0;
  let failed = 0;
  let nextIdx = 0;
  let stopEarly = false;

  async function worker(workerId) {
    // Stagger workers slightly to avoid burst RPM spikes
    if (workerId > 0) await new Promise(r => setTimeout(r, workerId * 800));
    while (!stopEarly && nextIdx < targets.length) {
      const i = nextIdx++;
      const row = targets[i];
      console.log(`[${i + 1}/${targets.length}] Analyzing ${row.date} (${row.videoId}) ${row.rawTitle}...`);
      try {
        const result = await analyzeVideoWithGemini(apiKey, row.url, model);
        if (result.passage) {
          row.passage = result.passage.trim();
          if (result.title) row.title = result.title.trim();
          if (result.preacher) row.preacher = result.preacher.trim();
          saveCsvRows(headers, rows);
          success++;
          console.log(`  ✓ [${result.confidence || '?'}] ${row.passage} | ${row.title} (${row.preacher})`);
        } else {
          skipped++;
          console.log(`  - 본문 미확인 (${row.videoId})`);
        }
      } catch (err) {
        failed++;
        console.error(`  ✗ 실패 (${row.videoId}): ${err.message}`);
        if (String(err.message).includes('429') || String(err.message).includes('quota')) {
          console.error('API 할당량에 도달했습니다. 지금까지의 결과는 CSV에 저장되었습니다.');
          stopEarly = true;
          break;
        }
      }
      if (!stopEarly && delayMs > 0) {
        await new Promise(r => setTimeout(r, delayMs));
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, targets.length) }, (_, idx) => worker(idx))
  );

  console.log(`\n완료: 성공 ${success}편, 본문미확인 ${skipped}편, 실패 ${failed}편. 저장 위치: ${csvPath}`);
  console.log('다음 명령으로 사이트 데이터에 반영하세요: node scripts/sync-sermons.mjs --reclassify-existing');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
