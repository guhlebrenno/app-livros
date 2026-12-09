/**
 * Normalização e gestão de múltiplas séries/coleções por livro.
 */
import { state } from './state.js';
import { normalizeText } from './utils.js';

export function getBookSeriesList(book) {
  if (!book || typeof book !== 'object') return [];
  const rawList = Array.isArray(book.seriesList) ? book.seriesList : [];
  const seen = new Set();
  const out = [];

  for (const item of rawList) {
    const name = String(item?.name || '').trim();
    if (!name) continue;
    const key = normalizeText(name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      volume: String(item?.volume ?? '').trim(),
      readingOrder: String(item?.readingOrder ?? '').trim()
    });
  }

  if (out.length === 0 && book.seriesName && String(book.seriesName).trim()) {
    out.push({
      name: String(book.seriesName).trim(),
      volume: String(book.seriesVolume ?? '').trim(),
      readingOrder: String(book.seriesReadingOrder ?? '').trim()
    });
  }

  return out;
}

export function setBookSeriesList(book, list) {
  if (!book || typeof book !== 'object') return [];
  const seen = new Set();
  const normalized = [];

  for (const item of (Array.isArray(list) ? list : [])) {
    const name = String(item?.name || '').trim();
    if (!name) continue;
    const key = normalizeText(name);
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push({
      name,
      volume: String(item?.volume ?? '').trim(),
      readingOrder: String(item?.readingOrder ?? '').trim()
    });
  }

  book.seriesList = normalized;
  const primary = normalized[0] || { name: '', volume: '', readingOrder: '' };
  book.seriesName = primary.name;
  book.seriesVolume = primary.volume;
  book.seriesReadingOrder = primary.readingOrder;
  return normalized;
}

export function normalizeBookSeriesFields(book) {
  if (!book || typeof book !== 'object') return book;
  setBookSeriesList(book, getBookSeriesList(book));
  return book;
}

export function addSeriesToBook(book, entry) {
  const name = String(entry?.name || '').trim();
  if (!book || !name) return false;
  const current = getBookSeriesList(book);
  const key = normalizeText(name);
  const existingIdx = current.findIndex(s => normalizeText(s.name) === key);
  const nextEntry = {
    name,
    volume: String(entry?.volume ?? '').trim(),
    readingOrder: String(entry?.readingOrder ?? '').trim()
  };

  if (existingIdx >= 0) {
    if (nextEntry.volume) current[existingIdx].volume = nextEntry.volume;
    if (nextEntry.readingOrder) current[existingIdx].readingOrder = nextEntry.readingOrder;
  } else {
    current.push(nextEntry);
  }
  setBookSeriesList(book, current);
  return true;
}

export function removeSeriesFromBookObject(book, seriesName) {
  if (!book || !seriesName) return;
  const key = normalizeText(seriesName);
  const filtered = getBookSeriesList(book).filter(s => normalizeText(s.name) !== key);
  setBookSeriesList(book, filtered);
}

export function getAllKnownSeriesNames() {
  const map = new Map();
  for (const name of Object.keys(state.seriesMetadata || {})) {
    const clean = String(name || '').trim();
    if (clean) map.set(normalizeText(clean), clean);
  }
  for (const b of state.books) {
    for (const s of getBookSeriesList(b)) {
      const key = normalizeText(s.name);
      if (!map.has(key)) map.set(key, s.name);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
