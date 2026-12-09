/**
 * Parsers puros para LibraryThing (.tsv), Goodreads (.csv), Kindle (My Clippings.txt)
 * e mapeamento inteligente de categorias por sinônimos.
 */
import { CATEGORY_SYNONYMS } from '../core/constants.js';
import { state } from '../core/state.js';
import { normalizeText } from '../core/utils.js';

export function parseTsvRecords(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0].split('\t').map(h => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).map(line => {
    const cols = line.split('\t');
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = String(cols[i] ?? '').trim().replace(/^"|"$/g, '');
    });
    return obj;
  });
}

export function parseCsvRecords(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let cur = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        cur.push(field.trim());
        field = '';
      } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
        if (ch === '\r') i++;
        cur.push(field.trim());
        if (cur.some(x => x !== '')) rows.push(cur);
        cur = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field !== '' || cur.length > 0) {
    cur.push(field.trim());
    rows.push(cur);
  }
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = r[idx] || ''; });
    return obj;
  });
}

export function normalizeFlexDateISO(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const br = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (br) return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }
  return '';
}

export function getFieldCI(row, candidates) {
  const keys = Object.keys(row || {});
  for (const c of candidates) {
    const target = normalizeText(c);
    const found = keys.find(k => normalizeText(k) === target);
    if (found && row[found]) return row[found];
  }
  return '';
}

export function extractSeriesFromTitle(rawTitle) {
  const m = String(rawTitle || '').match(/^(.*?)\s*\(([^()]+?),\s*#?([\d.]+)\)\s*$/);
  if (m) {
    return { cleanTitle: m[1].trim(), seriesName: m[2].trim(), seriesVolume: m[3].trim() };
  }
  return { cleanTitle: String(rawTitle || '').trim(), seriesName: '', seriesVolume: '' };
}

export function findSuggestedAppCategory(rawCat) {
  const norm = normalizeText(rawCat).replace(/^#+/, '');
  if (!norm) return '';
  const exact = state.shelves.find(s => normalizeText(s) === norm);
  if (exact) return exact;
  const synTarget = CATEGORY_SYNONYMS[norm];
  if (synTarget) {
    const inApp = state.shelves.find(s => normalizeText(s) === normalizeText(synTarget));
    if (inApp) return inApp;
  }
  const partial = state.shelves.find(s => normalizeText(s).includes(norm) || norm.includes(normalizeText(s)));
  return partial || '';
}

export function buildCategoryMapForRows(rows) {
  const counts = new Map();
  for (const r of rows) {
    const uniquePerBook = new Set(r.rawCategories || []);
    for (const cat of uniquePerBook) {
      const clean = String(cat || '').trim();
      if (!clean) continue;
      counts.set(clean, (counts.get(clean) || 0) + 1);
    }
  }

  const map = {};
  const sortedCats = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  for (const [rawCat, count] of sortedCats) {
    const norm = normalizeText(rawCat);
    const exactAppMatch = state.shelves.find(s => normalizeText(s) === norm);
    const suggestedAppMatch = findSuggestedAppCategory(rawCat);

    if (exactAppMatch) {
      map[rawCat] = {
        action: 'map',
        target: exactAppMatch,
        suggestion: exactAppMatch,
        isExact: true,
        count
      };
    } else {
      map[rawCat] = {
        action: 'keep',
        target: norm,
        suggestion: suggestedAppMatch,
        isExact: false,
        count
      };
    }
  }
  return map;
}

export function parseKindleClippingsBlocks(text, includeBookmarks = false) {
  const blocks = String(text || '').split('==========').map(b => b.trim()).filter(Boolean);
  const clippings = [];
  for (const blk of blocks) {
    const lines = blk.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const header = lines[0];
    const meta = lines[1];
    const bodyText = lines.slice(2).join(' ').trim();
    const isBookmark = /marcador|bookmark/i.test(meta) && !bodyText;
    if (isBookmark && !includeBookmarks) continue;

    const mTitle = header.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    const title = mTitle ? mTitle[1].trim() : header;
    const author = mTitle ? mTitle[2].trim() : 'Autor desconhecido';
    const pageMatch = meta.match(/(?:página|page|pág\.?)\s*(\d+)/i);
    const page = pageMatch ? Number(pageMatch[1]) : 0;

    clippings.push({
      title,
      author,
      page,
      quote: bodyText || '[Marcador de página]'
    });
  }
  return clippings;
}
