// Generates src/i18n/locales/<code>.json for every language in the catalog by
// translating the English source keys with Bing Translator's public web
// endpoint. Run with `node scripts/translate-locales.mjs` (optionally pass
// language codes and/or --force). Generated files are committed so the app
// itself never needs the network for the interface.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const localesDir = path.join(root, 'src', 'i18n', 'locales');
const source = JSON.parse(await fs.readFile(path.join(localesDir, 'en.json'), 'utf8'));

const CODES = [
  'zh', 'hi', 'es', 'fr', 'ar', 'bn', 'ru', 'pt', 'ur', 'id',
  'de', 'ja', 'sw', 'mr', 'te', 'tr', 'ta', 'vi', 'tl', 'ko',
  'fa', 'ha', 'ms', 'jv', 'it', 'th', 'gu', 'kn', 'pl', 'uk',
  'pa', 'ml', 'my', 'nl', 'ro', 'el', 'cs', 'sv', 'hu', 'he',
  'da', 'fi', 'no', 'sk', 'hr', 'sr', 'bg', 'ne', 'am',
];

// Bing language codes that differ from ISO 639-1.
const BING_CODES = {
  zh: 'zh-Hans',
  tl: 'fil',
  no: 'nb',
  sr: 'sr-Cyrl',
};

const SEPARATOR = '\n§§§\n';
const BRAND = 'Winnow';
const BRAND_MARK = 'XBRANDX';
const MAX_BATCH_ITEMS = 6;
const MAX_BATCH_CHARS = 600;
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Wrap placeholders ({name}) and the brand name in plain word markers so the
// translator keeps them intact (some languages return the source text when
// curly-brace placeholders are present).
function protect(text) {
  return text
    .split(BRAND)
    .join(BRAND_MARK)
    .replace(/\{(\w+)\}/g, 'XX$1XX');
}

function restore(text) {
  return text
    .split(BRAND_MARK)
    .join(BRAND)
    .replace(/XX(\w+?)XX/g, '{$1}');
}

let bingSession = null;

async function refreshBingSession() {
  const response = await fetch('https://www.bing.com/translator', {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(20000),
  });
  const html = await response.text();
  const abuse = /params_AbusePreventionHelper\s*=\s*\[([^\]]+)\]/.exec(html);
  const ig = /IG:"([^"]+)"/.exec(html);
  const iid = /data-iid="([^"]+)"/.exec(html);
  if (!abuse || !ig || !iid) {
    throw new Error('Could not read the Bing translator session tokens');
  }
  const parts = abuse[1].split(',').map((part) => part.trim().replace(/^"|"$/g, ''));
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  bingSession = { key: parts[0], token: parts[1], ig: ig[1], iid: iid[1], cookie, createdAt: Date.now() };
}

async function requestTranslation(texts, target) {
  if (!bingSession || Date.now() - bingSession.createdAt > 45 * 60 * 1000) {
    console.log(`pending languages: ${targets.join(', ')}`);
await refreshBingSession();
  }
  const query = texts.map(protect).join(SEPARATOR);
  const url = `https://www.bing.com/ttranslatev3?isVertical=1&&IG=${bingSession.ig}&IID=${bingSession.iid}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': USER_AGENT,
      Referer: 'https://www.bing.com/translator',
      Cookie: bingSession.cookie,
    },
    signal: AbortSignal.timeout(30000),
    body: new URLSearchParams({
      fromLang: 'en',
      to: BING_CODES[target] ?? target,
      text: query,
      token: bingSession.token,
      key: bingSession.key,
    }).toString(),
  });
  if (!response.ok) {
    const message = `HTTP ${response.status} for ${target}`;
    if (response.status === 401 || response.status === 403 || response.status === 429) {
      bingSession = null;
    }
    throw new Error(message);
  }
  const data = await response.json();
  if (!Array.isArray(data) || !data[0]?.translations?.[0]?.text) {
    bingSession = null;
    throw new Error(`Unexpected response for ${target}: ${JSON.stringify(data).slice(0, 120)}`);
  }
  return data[0].translations[0].text;
}

async function translateBatch(texts, target) {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const combined = await requestTranslation(texts, target);
      const parts = combined.split(SEPARATOR);
      if (parts.length === texts.length) {
        return parts.map((part) => restore(part.trim()));
      }
      // Separator lost: translate one by one to keep alignment.
      const single = [];
      for (const text of texts) {
        const translated = await requestTranslation([text], target);
        single.push(restore(translated.trim()));
        await sleep(120);
      }
      return single;
    } catch (error) {
      console.error(`${target}: attempt ${attempt + 1} failed: ${error.message}`);
      if (attempt === 5) throw error;
      await sleep(1000 * (attempt + 1) ** 2);
    }
  }
  return texts;
}

// Bing does not offer Javanese; MyMemory does, one string per request.
async function translateWithMyMemory(text) {
  const response = await fetch(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(protect(text))}&langpair=en|jv-ID`,
    { signal: AbortSignal.timeout(20000) },
  );
  const data = await response.json();
  const output = data?.responseData?.translatedText;
  if (!output || /MYMEMORY WARNING|INVALID/i.test(output)) {
    throw new Error('MyMemory could not translate Javanese');
  }
  return restore(output.trim());
}

async function translateJavanese(keys, result) {
  const cache = new Map();
  for (const key of keys) {
    const original = source[key];
    const placeholder = /^[\w.+{}#\-/:]+$/.test(original);
    let value = original;
    if (!placeholder) {
      try {
        value = cache.get(original) ?? (await translateWithMyMemory(original));
        cache.set(original, value);
      } catch {
        value = original;
      }
      await sleep(150);
    }
    const placeholders = original.match(/\{\w+\}/g) ?? [];
    const intact = placeholders.every((token) => value.includes(token));
    result[key] = value && intact && !value.includes(BRAND_MARK) ? value : original;
  }
}

async function translateLanguage(code) {
  const keys = Object.keys(source);
  const result = {};

  if (code === 'jv') {
    await translateJavanese(keys, result);
  } else {
    // Group consecutive keys into requests small enough for Bing to accept.
    let index = 0;
    while (index < keys.length) {
      const batchKeys = [];
      let chars = 0;
      while (index + batchKeys.length < keys.length && batchKeys.length < MAX_BATCH_ITEMS) {
        const nextKey = keys[index + batchKeys.length];
        const nextLength = source[nextKey].length + SEPARATOR.length;
        if (batchKeys.length > 0 && chars + nextLength > MAX_BATCH_CHARS) break;
        chars += nextLength;
        batchKeys.push(nextKey);
      }

      const batchValues = batchKeys.map((key) => source[key]);
      const translated = await translateBatch(batchValues, code);
      batchKeys.forEach((key, offset) => {
        const value = translated[offset];
        const placeholders = source[key].match(/\{\w+\}/g) ?? [];
        const intact = placeholders.every((token) => value.includes(token));
        result[key] = value && intact && !value.includes(BRAND_MARK) ? value : source[key];
      });
      index += batchKeys.length;
      await sleep(200);
    }
  }

  await fs.writeFile(path.join(localesDir, `${code}.json`), JSON.stringify(result, null, 2) + '\n', 'utf8');
  console.log(`translated ${code} (${keys.length} keys)`);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const requested = args.filter((arg) => arg !== '--force');
const englishKeys = Object.keys(source);
const isComplete = async (code) => {
  if (force) return false;
  try {
    const messages = JSON.parse(await fs.readFile(path.join(localesDir, `${code}.json`), 'utf8'));
    return englishKeys.every((key) => typeof messages[key] === 'string' && messages[key] !== '');
  } catch {
    return false;
  }
};

const targets = [];
for (const code of requested.length > 0 ? requested : CODES) {
  if (!(await isComplete(code))) targets.push(code);
}

console.log(`pending languages: ${targets.join(', ')}`);
await refreshBingSession();
console.log('Bing session ready');

const failed = [];
let nextIndex = 0;

async function worker() {
  while (nextIndex < targets.length) {
    const code = targets[nextIndex++];
    try {
      await translateLanguage(code);
    } catch (error) {
      failed.push(code);
      console.error(`failed ${code}: ${error.message}`);
    }
  }
}

await Promise.all(Array.from({ length: Math.min(4, targets.length) }, () => worker()));

if (failed.length > 0) {
  console.error(`failed languages: ${failed.join(', ')}`);
  process.exitCode = 1;
}
