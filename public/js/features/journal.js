/**
 * Aba Diário Global: busca unificada de citações/anotações, filtros por tipo/#tag e compositor rápido.
 */
import { JOURNAL_TAG_SUGGESTIONS } from '../core/constants.js';
import { state } from '../core/state.js';
import {
  escapeAttrJs,
  escapeHtml,
  formatDateBR,
  generateLocalId,
  getBookReadingOptions,
  getLocalTodayISO,
  normalizeText,
  parseTagList,
  showToast
} from '../core/utils.js';
import { persistBookToCloud } from '../services/firebase-cloud.js';
import { deleteDetailJournalEntry } from './book-detail.js';
import { getAllJournalEntriesFlat } from './library-view.js';

export function onGlobalComposerBookChange() {
  const bookId = document.getElementById('globalComposerBookSelect')?.value || '';
  const readingSel = document.getElementById('globalComposerReadingSelect');
  if (!readingSel) return;
  const book = state.books.find(b => b.id === bookId);
  if (!book) {
    readingSel.innerHTML = `<option value="">Geral do livro (sem vínculo)</option>`;
    return;
  }
  const options = getBookReadingOptions(book);
  readingSel.innerHTML = `<option value="">Geral do livro (sem vínculo)</option>` +
    options.map(opt => `<option value="${escapeHtml(opt.id)}">${escapeHtml(opt.label)}</option>`).join('');
  // Se estiver lendo agora, já sugere a leitura atual; se for lido com apenas 1 leitura, mantém geral ou deixa fácil selecionar
  if (book.status === 'reading') {
    readingSel.value = 'current';
  }
}

export function toggleGlobalJournalComposer(force) {
  const box = document.getElementById('globalJournalComposerBox');
  if (!box) return;
  const show = typeof force === 'boolean' ? force : box.classList.contains('hidden');
  if (show) {
    const sel = document.getElementById('globalComposerBookSelect');
    if (sel) {
      const statusTag = { reading: '[Lendo] ', read: '[Lido] ', 'to-read': '[Para ler] ', abandoned: '[Abandonado] ', 'shelf-only': '[Estante] ' };
      const sortedBooks = [...state.books].sort((a, b) => {
        const order = { reading: 0, read: 1, 'to-read': 2, abandoned: 3, 'shelf-only': 4 };
        const diff = (order[a.status] ?? 9) - (order[b.status] ?? 9);
        return diff !== 0 ? diff : String(a.title || '').localeCompare(String(b.title || ''), 'pt-BR');
      });
      sel.innerHTML = sortedBooks.length > 0
        ? sortedBooks.map(b => `<option value="${escapeHtml(b.id)}">${escapeHtml((statusTag[b.status] || '') + (b.title || 'Sem título'))} — ${escapeHtml(b.author || '')}</option>`).join('')
        : `<option value="">Cadastre um livro primeiro</option>`;
    }
    onGlobalComposerBookChange();
    document.getElementById('globalComposerDateInput').value = getLocalTodayISO();
    const sugBox = document.getElementById('globalComposerTagSuggestions');
    if (sugBox) {
      sugBox.innerHTML = JOURNAL_TAG_SUGGESTIONS.map(t => `<button type="button" onclick="appendGlobalComposerTag('${escapeAttrJs(t)}')" class="px-2 py-0.5 rounded-full bg-white border border-gr-border text-[10px] text-gr-muted">+ #${escapeHtml(t)}</button>`).join('');
    }
  }
  box.classList.toggle('hidden', !show);
}

export function appendGlobalComposerTag(tag) {
  const inp = document.getElementById('globalComposerTagsInput');
  if (!inp) return;
  const cur = parseTagList(inp.value);
  if (!cur.includes(tag)) cur.push(tag);
  inp.value = cur.map(t => `#${t}`).join(' ');
}

export async function submitGlobalJournalEntry() {
  const bookId = document.getElementById('globalComposerBookSelect')?.value || '';
  const book = state.books.find(b => b.id === bookId);
  if (!book) {
    showToast('Selecione um livro válido.');
    return;
  }
  const quote = String(document.getElementById('globalComposerQuoteInput')?.value || '').trim();
  const note = String(document.getElementById('globalComposerNoteInput')?.value || '').trim();
  const tags = parseTagList(document.getElementById('globalComposerTagsInput')?.value || '');
  const page = Number(document.getElementById('globalComposerPageInput')?.value) || 0;
  const date = document.getElementById('globalComposerDateInput')?.value || getLocalTodayISO();
  const readingSel = document.getElementById('globalComposerReadingSelect');
  const readingId = readingSel?.value || '';
  const readingLabel = readingId ? (readingSel.options[readingSel.selectedIndex]?.text || '') : '';

  if (!quote && !note) {
    showToast('Preencha uma citação ou anotação.');
    return;
  }

  if (!Array.isArray(book.journalEntries)) book.journalEntries = [];
  book.journalEntries.unshift({
    id: generateLocalId('j'),
    date,
    quote,
    note,
    page,
    tags,
    readingId,
    readingLabel
  });
  book.updatedAt = Date.now();

  document.getElementById('globalComposerQuoteInput').value = '';
  document.getElementById('globalComposerNoteInput').value = '';
  document.getElementById('globalComposerTagsInput').value = '';
  document.getElementById('globalComposerPageInput').value = '';

  await persistBookToCloud(book);
  toggleGlobalJournalComposer(false);
  renderGlobalJournal();
  showToast('Registro salvo no diário!');
}

export function setGlobalJournalSearch(val) {
  state.globalJournalSearch = val || '';
  document.getElementById('btnClearGlobalJournalSearch')?.classList.toggle('hidden', !state.globalJournalSearch);
  renderGlobalJournal();
}

export function clearGlobalJournalSearch() {
  const inp = document.getElementById('globalJournalSearchInput');
  if (inp) inp.value = '';
  setGlobalJournalSearch('');
}

export function setGlobalJournalTypeFilter(type) {
  state.globalJournalTypeFilter = type;
  document.querySelectorAll('.jtype-filter-btn').forEach(btn => {
    const active = btn.getAttribute('data-jtype') === type;
    btn.className = active
      ? 'jtype-filter-btn shrink-0 px-3 py-1 rounded-full text-[11px] font-bold bg-gr-brown text-white transition'
      : 'jtype-filter-btn shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold bg-gr-tag text-gr-brown transition';
  });
  renderGlobalJournal();
}

export function setGlobalJournalTagFilter(tag) {
  state.globalJournalTagFilter = state.globalJournalTagFilter === tag ? 'all' : tag;
  renderGlobalJournal();
}

export function setGlobalJournalSort(val) {
  state.globalJournalSort = val || 'recent';
  renderGlobalJournal();
}

export function renderGlobalJournal() {
  const container = document.getElementById('globalJournalListContainer');
  const tagsBar = document.getElementById('globalJournalTagsBar');
  const subEl = document.getElementById('globalJournalStatsSubtitle');
  if (!container) return;

  const allEntries = getAllJournalEntriesFlat();
  const allTags = Array.from(new Set(allEntries.flatMap(e => Array.isArray(e.tags) ? e.tags : []))).sort();

  if (tagsBar) {
    tagsBar.innerHTML = allTags.length === 0 ? '' : allTags.map(t => {
      const active = state.globalJournalTagFilter === t;
      return `<button type="button" onclick="setGlobalJournalTagFilter('${escapeAttrJs(t)}')" class="shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold border ${active ? 'bg-gr-teal text-white border-gr-teal' : 'bg-gr-bg text-gr-muted border-gr-border'}">#${escapeHtml(t)}</button>`;
    }).join('');
  }

  const q = normalizeText(state.globalJournalSearch);
  const filtered = allEntries.filter(e => {
    if (state.globalJournalTypeFilter === 'quotes' && !e.quote) return false;
    if (state.globalJournalTypeFilter === 'notes' && !e.note) return false;
    if (state.globalJournalTagFilter !== 'all' && !(e.tags || []).includes(state.globalJournalTagFilter)) return false;
    if (q) {
      const hay = normalizeText(`${e.quote || ''} ${e.note || ''} ${e.bookTitle} ${e.bookAuthor} ${(e.tags || []).join(' ')}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    if (state.globalJournalSort === 'oldest') return String(a.date || '').localeCompare(String(b.date || ''));
    if (state.globalJournalSort === 'book') return String(a.bookTitle || '').localeCompare(String(b.bookTitle || ''), 'pt-BR');
    return String(b.date || '').localeCompare(String(a.date || ''));
  });

  if (subEl) subEl.textContent = `${filtered.length} registro(s) no seu diário de leitura`;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-3xl border border-gr-border p-8 text-center space-y-2 card-soft">
        <p class="font-serif font-bold text-sm text-gr-brown">Nenhuma citação ou anotação encontrada</p>
        <p class="text-xs text-gr-muted">Toque em <strong>+ Nova Nota</strong> acima para registrar trechos marcantes das suas leituras.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(e => `
    <div class="bg-white rounded-2xl border border-gr-border p-3.5 space-y-2 card-soft">
      <div class="flex items-center justify-between gap-2">
        <button type="button" onclick="openBookDetailModal('${escapeAttrJs(e.bookId)}')" class="text-left min-w-0">
          <div class="font-serif font-bold text-xs text-gr-brown truncate">${escapeHtml(e.bookTitle)}</div>
          <div class="text-[10px] text-gr-muted truncate">${escapeHtml(e.bookAuthor)} ${e.page ? `· pág. ${escapeHtml(e.page)}` : ''} · ${formatDateBR(e.date)}</div>
        </button>
        <button type="button" onclick="deleteGlobalJournalEntry('${escapeAttrJs(e.bookId)}', '${escapeAttrJs(e.id)}')" class="text-red-600 text-[11px] font-bold shrink-0">Excluir</button>
      </div>
      ${e.readingLabel ? `<div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 border border-gr-teal/25 text-gr-teal text-[10px] font-semibold">${escapeHtml(e.readingLabel)}</div>` : ''}
      ${e.quote ? `<blockquote class="font-serif italic text-xs text-gr-brown border-l-2 border-gr-teal pl-2.5 leading-relaxed">“${escapeHtml(e.quote)}”</blockquote>` : ''}
      ${e.note ? `<p class="text-xs text-gr-text leading-relaxed">${escapeHtml(e.note)}</p>` : ''}
      ${Array.isArray(e.tags) && e.tags.length ? `<div class="flex flex-wrap gap-1">${e.tags.map(t => `<span class="px-2 py-0.5 rounded-full bg-gr-tag text-gr-muted text-[10px]">#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
    </div>
  `).join('');
}

export async function deleteGlobalJournalEntry(bookId, entryId) {
  await deleteDetailJournalEntry(bookId, entryId);
  renderGlobalJournal();
}
