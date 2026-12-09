/**
 * Utilitários gerais: armazenamento seguro, sanitização HTML/JS, datas, ISBN, badges e notificações.
 */
import { state } from './state.js';

const memoryStorageFallback = new Map();

export function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (e) {
    return memoryStorageFallback.get(key) ?? null;
  }
}

export function safeStorageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (e) {
    memoryStorageFallback.set(key, String(value));
  }
}

export function safeStorageRemove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch (e) {
    memoryStorageFallback.delete(key);
  }
}

export function getVaultStorageKey(uid) {
  return `meu_acervo_vault_${uid || 'local_default'}`;
}

export function refreshIcons() {
  try {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  } catch (e) {}
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeJsString(str) {
  return String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '');
}

export function escapeAttrJs(str) {
  return escapeHtml(escapeJsString(str));
}

export function normalizeText(str) {
  return String(str ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function extractIsbnDigits(raw) {
  const digits = String(raw || '').replace(/[^0-9Xx]/g, '').toUpperCase();
  return (digits.length === 10 || digits.length === 13) ? digits : '';
}

export function parseTagList(raw) {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map(t => normalizeText(String(t).replace(/^#+/, ''))).filter(Boolean)));
  }
  return Array.from(new Set(
    String(raw || '')
      .split(/[\s,;]+/)
      .map(t => normalizeText(t.replace(/^#+/, '')))
      .filter(Boolean)
  ));
}

export function generateLocalId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getLocalTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateBR(isoStr) {
  if (!isoStr) return '';
  const m = String(isoStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoStr;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function formatDateTimeBR(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (isNaN(dt.getTime())) return formatDateBR(isoStr);
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const y = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${d}/${m}/${y} ${hh}:${mm}`;
}

export function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function getFormatLabel(formatId) {
  const found = state.formats.find(f => f.id === formatId || normalizeText(f.label) === normalizeText(formatId));
  return found ? found.label : (formatId || 'Físico');
}

export function getOwnershipLabel(ownId) {
  const found = state.ownerships.find(o => o.id === ownId || normalizeText(o.label) === normalizeText(ownId));
  return found ? found.label : (ownId || 'Pessoal');
}

export function getStatusBadgeInfo(status) {
  switch (status) {
    case 'reading': return { label: 'Lendo', cls: 'bg-teal-50 text-gr-teal border-gr-teal/30' };
    case 'read': return { label: 'Lido', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
    case 'shelf-only': return { label: 'Na Estante', cls: 'bg-gr-tag text-gr-brown border-gr-border' };
    case 'abandoned': return { label: 'Abandonado', cls: 'bg-red-50 text-red-700 border-red-200' };
    default: return { label: 'Para Ler', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
  }
}

export function renderStarRatingHtml(rating) {
  const val = Number(rating) || 0;
  if (val <= 0) return '';
  const full = Math.floor(val);
  const half = (val - full) >= 0.4;
  const stars = '★'.repeat(full) + (half ? '½' : '');
  return `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600"><span>${stars}</span><span>${val.toFixed(1).replace('.0', '')}</span></span>`;
}

export function getBookReadingOptions(book) {
  if (!book) return [];
  const options = [];
  if (book.status === 'reading') {
    const total = Number(book.pages) || 0;
    const cur = Number(book.currentPage) || 0;
    const pct = total > 0 ? Math.min(100, Math.round((cur / total) * 100)) : (Number(book.currentPercent) || 0);
    options.push({
      id: 'current',
      label: `Leitura atual (Lendo agora${pct > 0 ? ` · ${pct}%` : ''})`
    });
  }
  const hist = Array.isArray(book.readingHistory) ? book.readingHistory : [];
  hist.forEach((h, i) => {
    const kind = i === 0 ? 'Leitura' : `Releitura #${i}`;
    const startPart = h.startDate ? `${formatDateBR(h.startDate)} → ` : '';
    const endPart = h.endDate ? formatDateBR(h.endDate) : 'sem data';
    options.push({
      id: h.id,
      label: `${kind} (${startPart}${endPart})`
    });
  });
  return options;
}

let toastTimer = null;
export function showToast(message) {
  const el = document.getElementById('toastNotification');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
}
