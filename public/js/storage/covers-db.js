/**
 * Armazenamento leve de capas em IndexedDB dedicado + compressão WebP/JPEG.
 */
import { IDB_COVER_PREFIX } from '../core/constants.js';
import { state, appHooks } from '../core/state.js';
import { escapeHtml, escapeAttrJs, generateLocalId, showToast } from '../core/utils.js';

export function isIdbCoverRef(url) {
  return typeof url === 'string' && url.startsWith(IDB_COVER_PREFIX);
}

export function normalizeExternalCoverUrl(url) {
  let clean = String(url || '').trim();
  if (!clean || clean.startsWith('data:') || isIdbCoverRef(clean)) return clean;
  clean = clean.replace(/^http:\/\//i, 'https://');
  if (/books\.google\./i.test(clean)) {
    clean = clean.replace(/&edge=curl/gi, '').replace(/zoom=[0345]/gi, 'zoom=1');
  }
  if (/covers\.openlibrary\.org/i.test(clean)) {
    clean = clean.replace(/-L\.jpg/i, '-M.jpg');
  }
  return clean;
}

export function resolveBookCoverSrc(coverUrl) {
  const raw = String(coverUrl || '').trim();
  if (!raw) return '';
  if (isIdbCoverRef(raw)) {
    return state.resolvedCoverUriCache.get(raw) || '';
  }
  return normalizeExternalCoverUrl(raw);
}

export function openCoversIndexedDB() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open('MeuAcervoCoversDB', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('covers')) db.createObjectStore('covers');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

export async function saveCoverDataToCoversDB(coverRef, compactDataUrl) {
  if (!coverRef || !compactDataUrl) return;
  state.resolvedCoverUriCache.set(coverRef, compactDataUrl);
  state.coverBytesSizeCache.set(coverRef, compactDataUrl.length);
  const db = await openCoversIndexedDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('covers', 'readwrite');
      tx.objectStore('covers').put(compactDataUrl, coverRef);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (e) {
      resolve();
    }
  });
}

export async function getCoverDataFromCoversDB(coverRef) {
  if (!coverRef) return '';
  if (state.resolvedCoverUriCache.has(coverRef)) return state.resolvedCoverUriCache.get(coverRef) || '';
  const db = await openCoversIndexedDB();
  if (!db) return '';
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('covers', 'readonly');
      const req = tx.objectStore('covers').get(coverRef);
      req.onsuccess = () => {
        const val = req.result || '';
        if (val) {
          state.resolvedCoverUriCache.set(coverRef, val);
          state.coverBytesSizeCache.set(coverRef, val.length);
        }
        resolve(val);
      };
      req.onerror = () => resolve('');
    } catch (e) {
      resolve('');
    }
  });
}

export async function hydrateAllIdbCoversToMemory() {
  const db = await openCoversIndexedDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('covers', 'readonly');
      const store = tx.objectStore('covers');
      const req = store.openCursor();
      req.onsuccess = (ev) => {
        const cursor = ev.target?.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
            state.resolvedCoverUriCache.set(cursor.key, cursor.value);
            state.coverBytesSizeCache.set(cursor.key, cursor.value.length);
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch (e) {
      resolve();
    }
  });
}

export function compressImageElementToCompactDataUrl(img, maxW = 210, maxH = 315) {
  const canvas = document.createElement('canvas');
  const ratio = Math.min(1, maxW / (img.width || maxW), maxH / (img.height || maxH));
  canvas.width = Math.max(1, Math.round((img.width || maxW) * ratio));
  canvas.height = Math.max(1, Math.round((img.height || maxH) * ratio));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let out = '';
  try {
    out = canvas.toDataURL('image/webp', 0.68);
  } catch (e) {}
  if (!out || !out.startsWith('data:image/webp')) {
    out = canvas.toDataURL('image/jpeg', 0.65);
  }
  return out;
}

export function compressDataUrlAsync(rawDataUrl, maxW = 210, maxH = 315) {
  return new Promise((resolve) => {
    if (!rawDataUrl || !rawDataUrl.startsWith('data:image/')) return resolve(rawDataUrl);
    const img = new Image();
    img.onload = () => {
      try {
        const compact = compressImageElementToCompactDataUrl(img, maxW, maxH);
        resolve(compact.length < rawDataUrl.length ? compact : rawDataUrl);
      } catch (e) {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export async function storeCompactCoverAndGetRef(rawDataUrl, preferredKey = '') {
  const compact = await compressDataUrlAsync(rawDataUrl, 210, 315);
  const ref = preferredKey || `${IDB_COVER_PREFIX}${generateLocalId('cov')}`;
  await saveCoverDataToCoversDB(ref, compact);
  return { ref, bytes: compact.length };
}

export async function migrateHeavyCoversToStore(triggerSave = true) {
  let migratedCount = 0;
  let savedBytes = 0;
  for (const b of state.books) {
    const raw = String(b.coverUrl || '').trim();
    if (!raw) continue;
    if (raw.startsWith('data:image/')) {
      const beforeLen = raw.length;
      const { ref, bytes } = await storeCompactCoverAndGetRef(raw, `${IDB_COVER_PREFIX}${b.id}`);
      b.coverUrl = ref;
      migratedCount++;
      savedBytes += Math.max(0, beforeLen - ref.length);
      state.coverBytesSizeCache.set(ref, bytes);
    } else if (!isIdbCoverRef(raw)) {
      const norm = normalizeExternalCoverUrl(raw);
      if (norm !== raw) {
        b.coverUrl = norm;
        migratedCount++;
      }
    }
  }
  if (migratedCount > 0 && triggerSave) {
    await appHooks.saveAllToLocalVault?.();
    appHooks.renderBooks();
  }
  return { migratedCount, savedBytes };
}

export async function optimizeAllStoredCovers() {
  let optimizedCount = 0;
  let bytesSaved = 0;
  for (const b of state.books) {
    const raw = String(b.coverUrl || '').trim();
    if (!raw) continue;
    if (raw.startsWith('data:image/')) {
      const before = raw.length;
      const { ref, bytes } = await storeCompactCoverAndGetRef(raw, `${IDB_COVER_PREFIX}${b.id}`);
      b.coverUrl = ref;
      optimizedCount++;
      bytesSaved += Math.max(0, before - bytes);
    } else if (isIdbCoverRef(raw)) {
      const existingData = await getCoverDataFromCoversDB(raw);
      if (existingData && existingData.startsWith('data:image/')) {
        const before = existingData.length;
        const compact = await compressDataUrlAsync(existingData, 210, 315);
        if (compact.length < before) {
          await saveCoverDataToCoversDB(raw, compact);
          optimizedCount++;
          bytesSaved += (before - compact.length);
        }
      }
    } else {
      const norm = normalizeExternalCoverUrl(raw);
      if (norm !== raw) {
        b.coverUrl = norm;
        optimizedCount++;
      }
    }
  }
  await appHooks.saveAllToLocalVault?.();
  appHooks.renderBooks();
  appHooks.updateCoverStorageStatsUI();
  const savedKb = Math.round(bytesSaved / 1024);
  showToast(optimizedCount > 0
    ? `${optimizedCount} capa(s) otimizada(s)! Economia de ~${savedKb} KB.`
    : 'Todas as capas já estão no formato leve ideal!');
}

export function computeCoverStorageMetrics() {
  let withCover = 0;
  let missingCover = 0;
  let inlineJsonBytes = 0;
  let idbCoverBytes = 0;
  for (const b of state.books) {
    const c = String(b.coverUrl || '').trim();
    if (!c) {
      missingCover++;
    } else {
      withCover++;
      inlineJsonBytes += c.length;
      if (isIdbCoverRef(c)) {
        idbCoverBytes += (state.coverBytesSizeCache.get(c) || 0);
      }
    }
  }
  return { withCover, missingCover, inlineJsonBytes, idbCoverBytes };
}

export function updateCoverStorageStatsUI() {
  const lbl = document.getElementById('coverStorageStatsLabel');
  const pill = document.getElementById('coverStorageWeightPill');
  if (!lbl && !pill) return;
  const m = computeCoverStorageMetrics();
  const jsonKb = (m.inlineJsonBytes / 1024).toFixed(1);
  const idbKb = Math.round(m.idbCoverBytes / 1024);
  if (lbl) {
    lbl.textContent = `${m.withCover} com capa · ${m.missingCover} sem capa · JSON: ${jsonKb} KB${idbKb > 0 ? ` (Cache local: ${idbKb} KB)` : ''}`;
  }
  if (pill) {
    const isHeavy = m.inlineJsonBytes > 120 * 1024;
    pill.textContent = isHeavy ? `${jsonKb} KB (Comprimir)` : `${jsonKb} KB · Leve`;
    pill.className = isHeavy
      ? 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800'
      : 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-gr-teal';
  }
}

export async function hydrateSingleIdbCoverInDom(coverRef) {
  const dataUrl = await getCoverDataFromCoversDB(coverRef);
  if (!dataUrl) return;
  document.querySelectorAll(`[data-idb-cover="${CSS.escape(coverRef)}"]`).forEach(el => {
    const alt = el.getAttribute('data-alt') || 'Capa';
    el.innerHTML = `<img src="${escapeHtml(dataUrl)}" alt="${escapeHtml(alt)}" decoding="async" class="w-full h-full object-cover" />`;
    el.removeAttribute('data-idb-cover');
  });
}

export function getCoverThumbHtml(book, sizeClass = 'w-11 h-16') {
  const title = escapeHtml(book?.title || 'Livro');
  const shortTitle = escapeHtml((book?.title || 'Sem capa').slice(0, 24));
  const rawUrl = String(book?.coverUrl || '').trim();

  if (rawUrl) {
    if (isIdbCoverRef(rawUrl)) {
      const cached = state.resolvedCoverUriCache.get(rawUrl);
      if (cached) {
        return `<div class="${sizeClass} rounded-lg overflow-hidden bg-gr-tag border border-gr-border shrink-0 book-shadow"><img src="${escapeHtml(cached)}" alt="${title}" decoding="async" class="w-full h-full object-cover" /></div>`;
      }
      setTimeout(() => hydrateSingleIdbCoverInDom(rawUrl), 0);
      return `<div data-idb-cover="${escapeHtml(rawUrl)}" data-alt="${title}" class="${sizeClass} rounded-lg overflow-hidden bg-gr-tag border border-gr-border flex items-center justify-center p-1 text-center shrink-0"><span class="text-[9px] font-serif font-bold text-gr-brown leading-tight line-clamp-3">${shortTitle}</span></div>`;
    }
    const resolvedUrl = normalizeExternalCoverUrl(rawUrl);
    return `<div class="${sizeClass} rounded-lg overflow-hidden bg-gr-tag border border-gr-border shrink-0 book-shadow"><img src="${escapeHtml(resolvedUrl)}" alt="${title}" loading="lazy" decoding="async" onerror="this.parentElement.innerHTML='<div class=\\'w-full h-full flex items-center justify-center p-1 text-center text-[9px] font-serif font-bold text-gr-brown leading-tight\\'>${escapeAttrJs((book?.title || '').slice(0, 22))}</div>'" class="w-full h-full object-cover" /></div>`;
  }
  return `<div class="${sizeClass} rounded-lg bg-gr-tag border border-gr-border flex items-center justify-center p-1 text-center shrink-0"><span class="text-[9px] font-serif font-bold text-gr-brown leading-tight line-clamp-3">${shortTitle}</span></div>`;
}
