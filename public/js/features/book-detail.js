/**
 * Ficha detalhada do livro (Resumo, Diário e Leituras), progresso rápido (página <-> % Kindle)
 * e modal de confirmação de exclusão.
 */
import { JOURNAL_TAG_SUGGESTIONS } from '../core/constants.js';
import { state, appHooks } from '../core/state.js';
import { getBookSeriesList } from '../core/series-utils.js';
import {
  escapeAttrJs,
  escapeHtml,
  formatDateBR,
  generateLocalId,
  getBookReadingOptions,
  getFormatLabel,
  getLocalTodayISO,
  getOwnershipLabel,
  getStatusBadgeInfo,
  parseTagList,
  refreshIcons,
  renderStarRatingHtml,
  showToast
} from '../core/utils.js';
import { getCoverThumbHtml } from '../storage/covers-db.js';
import { updateAccountUI } from '../services/firebase-auth.js';
import { deleteBookFromCloud, persistBookToCloud } from '../services/firebase-cloud.js';
import { openEditBookModal } from './book-form.js';
import { renderBooks, renderRecallQuoteCard } from './library-view.js';

export function openDeleteConfirmModal(title, message, onConfirm) {
  const modal = document.getElementById('deleteConfirmModal');
  const titleEl = document.getElementById('deleteConfirmTitle');
  const msgEl = document.getElementById('deleteConfirmMessage');
  const btn = document.getElementById('confirmDeleteActionBtn');
  if (titleEl) titleEl.textContent = title || 'Confirmar Exclusão';
  if (msgEl) msgEl.textContent = message || 'Tem certeza que deseja continuar?';
  if (btn) {
    btn.onclick = async () => {
      closeDeleteConfirmModal();
      if (typeof onConfirm === 'function') await onConfirm();
    };
  }
  modal?.classList.remove('hidden');
}

export function closeDeleteConfirmModal() {
  document.getElementById('deleteConfirmModal')?.classList.add('hidden');
}

export function deleteBookById(bookId) {
  const book = state.books.find(b => b.id === bookId);
  if (!book) return;
  openDeleteConfirmModal(
    'Excluir Livro',
    `Deseja excluir "${book.title}" do seu acervo?`,
    async () => {
      state.books = state.books.filter(b => b.id !== bookId);
      await deleteBookFromCloud(bookId);
      closeBookDetailModal();
      renderBooks();
      updateAccountUI();
      showToast('Livro excluído.');
    }
  );
}

let editingReadingId = null;
let preselectedJournalReadingId = '';

export function openBookDetailModal(bookId) {
  const book = state.books.find(b => b.id === bookId);
  if (!book) return;
  state.activeDetailBookId = bookId;
  state.activeDetailTab = 'summary';
  editingReadingId = null;
  preselectedJournalReadingId = '';

  const coverBox = document.getElementById('detailCoverBox');
  if (coverBox) coverBox.innerHTML = getCoverThumbHtml(book, 'w-14 h-20');

  const sList = getBookSeriesList(book);
  const seriesBadge = document.getElementById('detailSeriesBadge');
  if (seriesBadge) {
    if (sList.length > 0) {
      seriesBadge.textContent = sList.map(s => s.volume ? `${s.name} #${s.volume}` : s.name).join(' · ');
      seriesBadge.classList.remove('hidden');
    } else {
      seriesBadge.classList.add('hidden');
    }
  }

  const titleEl = document.getElementById('detailTitle');
  if (titleEl) titleEl.textContent = book.title || 'Sem título';
  const authorEl = document.getElementById('detailAuthor');
  if (authorEl) authorEl.textContent = book.author || 'Autor desconhecido';
  const ratingEl = document.getElementById('detailRatingDisplay');
  if (ratingEl) ratingEl.innerHTML = renderStarRatingHtml(book.rating);

  const editBtn = document.getElementById('detailEditBtn');
  if (editBtn) editBtn.onclick = () => openEditBookModal(book.id);

  switchDetailTab('summary');
  document.getElementById('bookDetailModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeBookDetailModal() {
  document.getElementById('bookDetailModal')?.classList.add('hidden');
  state.activeDetailBookId = null;
  editingReadingId = null;
  preselectedJournalReadingId = '';
}

export function switchDetailTab(tab) {
  state.activeDetailTab = tab;
  ['summary', 'journal', 'readings'].forEach(t => {
    const btn = document.getElementById(`detailTab-${t}`);
    if (btn) {
      btn.className = t === tab
        ? 'detail-tab-btn flex-1 pb-2 text-xs font-bold border-b-2 border-gr-teal text-gr-teal'
        : 'detail-tab-btn flex-1 pb-2 text-xs font-semibold border-b-2 border-transparent text-gr-muted';
    }
  });
  renderBookDetailBody();
  refreshIcons();
}

export function renderBookDetailBody() {
  const body = document.getElementById('bookDetailTabBody');
  const book = state.books.find(b => b.id === state.activeDetailBookId);
  if (!body || !book) return;

  if (state.activeDetailTab === 'summary') {
    const stInfo = getStatusBadgeInfo(book.status);
    const totalPages = Number(book.pages) || 0;
    const curPage = Number(book.currentPage) || 0;
    const pct = totalPages > 0 ? Math.min(100, Math.round((curPage / totalPages) * 100)) : (Number(book.currentPercent) || 0);

    body.innerHTML = `
      <div class="space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="px-2.5 py-1 rounded-full border text-[11px] font-bold ${stInfo.cls}">${stInfo.label}</span>
          ${book.status === 'reading' ? `
            <button type="button" onclick="openQuickProgressModal('${escapeAttrJs(book.id)}')" class="px-3 py-1 rounded-full bg-gr-teal text-white font-bold text-[11px]">
              Atualizar Progresso (${pct}%)
            </button>
          ` : ''}
        </div>

        <div class="grid grid-cols-2 gap-2 bg-gr-bg p-3 rounded-2xl border border-gr-border">
          <div><span class="text-[10px] text-gr-muted block">Páginas</span><strong class="text-gr-brown">${totalPages > 0 ? totalPages : '—'}</strong></div>
          <div><span class="text-[10px] text-gr-muted block">Formato</span><strong class="text-gr-brown">${escapeHtml(getFormatLabel(book.format))}</strong></div>
          <div><span class="text-[10px] text-gr-muted block">Local</span><strong class="text-gr-brown">${escapeHtml(book.location || 'Em Casa')}</strong></div>
          <div><span class="text-[10px] text-gr-muted block">Posse</span><strong class="text-gr-brown">${escapeHtml(getOwnershipLabel(book.ownership))}</strong></div>
          ${book.publisher ? `<div><span class="text-[10px] text-gr-muted block">Editora</span><strong class="text-gr-brown">${escapeHtml(book.publisher)}</strong></div>` : ''}
          ${book.isbn ? `<div><span class="text-[10px] text-gr-muted block">ISBN</span><strong class="text-gr-brown font-mono">${escapeHtml(book.isbn)}</strong></div>` : ''}
          ${(() => {
            const lastH = Array.isArray(book.readingHistory) && book.readingHistory.length > 0 ? book.readingHistory[book.readingHistory.length - 1] : null;
            const startD = book.startDate || lastH?.startDate || '';
            return startD ? `<div><span class="text-[10px] text-gr-muted block">Iniciado em</span><strong class="text-gr-brown">${formatDateBR(startD)}</strong></div>` : '';
          })()}
          ${book.readDate ? `<div><span class="text-[10px] text-gr-muted block">Concluído em</span><strong class="text-gr-teal">${formatDateBR(book.readDate)}</strong></div>` : ''}
          ${book.editionBox ? `<div class="col-span-2"><span class="text-[10px] text-gr-muted block">Edição / Box</span><strong class="text-gr-brown">${escapeHtml(book.editionBox)}</strong></div>` : ''}
        </div>

        ${book.status === 'abandoned' && (book.abandonedPage || book.abandonedReason) ? `
          <div class="bg-red-50/70 border border-red-200 rounded-xl p-2.5 text-red-900 space-y-0.5">
            ${book.abandonedPage ? `<div class="font-bold">Parou na página ${escapeHtml(book.abandonedPage)}</div>` : ''}
            ${book.abandonedReason ? `<div class="text-[11px]">${escapeHtml(book.abandonedReason)}</div>` : ''}
          </div>
        ` : ''}

        ${book.loanNote ? `<div class="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-amber-900 font-medium">${escapeHtml(book.loanNote)}</div>` : ''}

        ${Array.isArray(book.shelves) && book.shelves.length > 0 ? `
          <div class="flex flex-wrap gap-1">${book.shelves.map(t => `<span class="px-2.5 py-0.5 rounded-full bg-gr-tag text-gr-brown text-[11px] font-semibold">#${escapeHtml(t)}</span>`).join('')}</div>
        ` : ''}

        ${Array.isArray(book.impressions) && book.impressions.length > 0 ? `
          <div class="flex flex-wrap gap-1">${book.impressions.map(im => `<span class="px-2.5 py-0.5 rounded-full bg-teal-50 border border-gr-teal/30 text-gr-teal text-[11px] font-semibold">${escapeHtml(im)}</span>`).join('')}</div>
        ` : ''}

        ${book.notes ? `
          <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-1">
            <span class="text-[10px] font-bold uppercase text-gr-muted">Sinopse / Observações</span>
            <p class="text-gr-text leading-relaxed whitespace-pre-line">${escapeHtml(book.notes)}</p>
          </div>
        ` : ''}

        <div class="pt-2">
          <button type="button" onclick="deleteBookById('${escapeAttrJs(book.id)}')" class="w-full py-2.5 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold">
            Excluir Livro do Acervo
          </button>
        </div>
      </div>
    `;
    return;
  }

  if (state.activeDetailTab === 'journal') {
    const entries = Array.isArray(book.journalEntries) ? book.journalEntries : [];
    const readingOpts = getBookReadingOptions(book);
    const defaultReadingVal = preselectedJournalReadingId || (book.status === 'reading' ? 'current' : '');
    preselectedJournalReadingId = '';
    body.innerHTML = `
      <div class="space-y-3 text-xs">
        <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-2">
          <span class="font-bold text-gr-brown block">Nova Citação ou Nota</span>
          ${readingOpts.length > 0 ? `
            <div>
              <label class="block text-[10px] text-gr-muted mb-0.5">Vincular à leitura (opcional)</label>
              <select id="detailNewJournalReadingSelect" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-xs text-gr-brown">
                <option value="">Geral do livro (sem vínculo)</option>
                ${readingOpts.map(opt => `<option value="${escapeHtml(opt.id)}" ${defaultReadingVal === opt.id ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          <textarea id="detailNewQuoteInput" rows="2" placeholder="Trecho citado do livro..." class="w-full bg-white rounded-xl border border-gr-border p-2 text-xs"></textarea>
          <input type="text" id="detailNewNoteInput" placeholder="Seu comentário pessoal..." class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
          <div>
            <input type="text" id="detailNewTagsInput" placeholder="#tags (ex: #estilo, #referencia)" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
            <div class="flex flex-wrap gap-1 mt-1.5">
              ${JOURNAL_TAG_SUGGESTIONS.map(t => `<button type="button" onclick="appendDetailJournalTag('${escapeAttrJs(t)}')" class="px-2 py-0.5 rounded-full bg-white border border-gr-border text-[10px] text-gr-muted hover:text-gr-brown">+ #${escapeHtml(t)}</button>`).join('')}
            </div>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <input type="number" id="detailNewPageInput" min="0" placeholder="Página" class="bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
            <input type="date" id="detailNewDateInput" value="${getLocalTodayISO()}" class="bg-white rounded-xl border border-gr-border px-2 py-1.5 text-xs" />
          </div>
          <button type="button" onclick="addDetailJournalEntry()" class="w-full py-2 rounded-xl bg-gr-teal text-white font-bold">Salvar no Diário</button>
        </div>

        <div class="space-y-2">
          ${entries.length === 0
            ? `<p class="text-center text-gr-muted py-4">Nenhuma citação ou nota registrada para este livro.</p>`
            : entries.map(e => `
              <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-1.5">
                <div class="flex items-center justify-between text-[10px] text-gr-muted">
                  <span>${formatDateBR(e.date)} ${e.page ? `· pág. ${escapeHtml(e.page)}` : ''}</span>
                  <button type="button" onclick="deleteDetailJournalEntry('${escapeAttrJs(book.id)}', '${escapeAttrJs(e.id)}')" class="text-red-600 font-bold">Excluir</button>
                </div>
                ${e.readingLabel ? `<div class="inline-flex items-center px-2 py-0.5 rounded-full bg-teal-50 border border-gr-teal/25 text-gr-teal text-[10px] font-semibold">${escapeHtml(e.readingLabel)}</div>` : ''}
                ${e.quote ? `<blockquote class="font-serif italic text-gr-brown border-l-2 border-gr-teal pl-2">“${escapeHtml(e.quote)}”</blockquote>` : ''}
                ${e.note ? `<p class="text-gr-text">${escapeHtml(e.note)}</p>` : ''}
                ${Array.isArray(e.tags) && e.tags.length ? `<div class="flex flex-wrap gap-1">${e.tags.map(t => `<span class="px-2 py-0.5 rounded-full bg-white border border-gr-border text-[10px] text-gr-muted">#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
              </div>
            `).join('')
          }
        </div>
      </div>
    `;
    return;
  }

  if (state.activeDetailTab === 'readings') {
    const hist = Array.isArray(book.readingHistory) ? book.readingHistory : [];
    const journalEntries = Array.isArray(book.journalEntries) ? book.journalEntries : [];
    body.innerHTML = `
      <div class="space-y-3 text-xs">
        <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-2">
          <span class="font-bold text-gr-brown block">Registrar Leitura / Releitura Concluída</span>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[10px] text-gr-muted mb-0.5">Início (opcional)</label>
              <input type="date" id="detailNewReadStartDate" value="${escapeHtml(book.startDate || '')}" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
            </div>
            <div>
              <label class="block text-[10px] text-gr-muted mb-0.5">Data de Conclusão</label>
              <input type="date" id="detailNewReadEndDate" value="${getLocalTodayISO()}" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[10px] text-gr-muted mb-0.5">Avaliação (0-5)</label>
              <input type="number" id="detailNewReadRating" min="0" max="5" step="0.5" value="${book.rating || 5}" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
            </div>
            <div>
              <label class="block text-[10px] text-gr-muted mb-0.5">Formato</label>
              <select id="detailNewReadFormat" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-xs">
                ${state.formats.map(f => `<option value="${escapeHtml(f.id)}" ${book.format === f.id ? 'selected' : ''}>${escapeHtml(f.label)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="block text-[10px] text-gr-muted mb-0.5">Comentário sobre a leitura (opcional)</label>
            <textarea id="detailNewReadComment" rows="2" placeholder="Impressões, contexto dessa leitura ou releitura..." class="w-full bg-white rounded-xl border border-gr-border p-2 text-xs"></textarea>
          </div>
          <button type="button" onclick="addDetailReadingRecord()" class="w-full py-2 rounded-xl bg-gr-teal text-white font-bold">+ Adicionar Leitura</button>
        </div>

        <div class="space-y-2">
          ${hist.length === 0
            ? `<p class="text-center text-gr-muted py-4">Nenhum registro histórico de leitura ainda.</p>`
            : hist.map((h, i) => {
              const titleLabel = i === 0 ? 'Leitura' : `Releitura #${i}`;
              const linkedComments = journalEntries.filter(je => je.readingId === h.id).length;
              if (editingReadingId === h.id) {
                return `
                  <div class="bg-white p-3 rounded-2xl border-2 border-gr-teal space-y-2">
                    <div class="flex items-center justify-between">
                      <span class="font-bold text-gr-teal">Corrigir ${titleLabel}</span>
                      <button type="button" onclick="cancelEditDetailReadingRecord()" class="text-[11px] text-gr-muted underline">Cancelar</button>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                      <div>
                        <label class="block text-[10px] text-gr-muted mb-0.5">Data de Início</label>
                        <input type="date" id="editReadStartDate" value="${escapeHtml(h.startDate || '')}" class="w-full bg-gr-bg rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
                      </div>
                      <div>
                        <label class="block text-[10px] text-gr-muted mb-0.5">Data de Conclusão</label>
                        <input type="date" id="editReadEndDate" value="${escapeHtml(h.endDate || '')}" class="w-full bg-gr-bg rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
                      </div>
                    </div>
                    <div class="grid grid-cols-3 gap-2">
                      <div>
                        <label class="block text-[10px] text-gr-muted mb-0.5">Páginas</label>
                        <input type="number" id="editReadPages" min="0" value="${Number(h.pages) || Number(book.pages) || 0}" class="w-full bg-gr-bg rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
                      </div>
                      <div>
                        <label class="block text-[10px] text-gr-muted mb-0.5">Nota (0-5)</label>
                        <input type="number" id="editReadRating" min="0" max="5" step="0.5" value="${Number(h.rating) || 0}" class="w-full bg-gr-bg rounded-xl border border-gr-border px-2.5 py-1.5 text-xs" />
                      </div>
                      <div>
                        <label class="block text-[10px] text-gr-muted mb-0.5">Formato</label>
                        <select id="editReadFormat" class="w-full bg-gr-bg rounded-xl border border-gr-border px-2 py-1.5 text-xs">
                          ${state.formats.map(f => `<option value="${escapeHtml(f.id)}" ${(h.format || book.format) === f.id ? 'selected' : ''}>${escapeHtml(f.label)}</option>`).join('')}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label class="block text-[10px] text-gr-muted mb-0.5">Comentário desta leitura</label>
                      <textarea id="editReadComment" rows="2" placeholder="Adicione ou corrija seu comentário..." class="w-full bg-gr-bg rounded-xl border border-gr-border p-2 text-xs">${escapeHtml(h.comment || '')}</textarea>
                    </div>
                    <button type="button" onclick="saveEditDetailReadingRecord('${escapeAttrJs(book.id)}', '${escapeAttrJs(h.id)}')" class="w-full py-2 rounded-xl bg-gr-teal text-white font-bold">Salvar Alterações</button>
                  </div>
                `;
              }
              return `
                <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-1.5">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="font-bold text-gr-brown">${titleLabel}</div>
                      <div class="text-[11px] text-gr-text">
                        ${h.startDate ? `Início: <strong>${formatDateBR(h.startDate)}</strong> · ` : '<span class="text-gr-muted">Início não informado · </span>'}
                        Conclusão: <strong class="text-gr-teal">${formatDateBR(h.endDate)}</strong>
                      </div>
                      <div class="text-[10px] text-gr-muted">
                        ${h.rating ? `${h.rating} ★` : 'Sem nota'} · ${escapeHtml(getFormatLabel(h.format || book.format))}${h.pages ? ` · ${h.pages} págs` : ''}
                      </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <button type="button" onclick="editDetailReadingRecord('${escapeAttrJs(h.id)}')" class="text-gr-teal font-bold text-[11px]">Editar</button>
                      <button type="button" onclick="deleteDetailReadingRecord('${escapeAttrJs(book.id)}', '${escapeAttrJs(h.id)}')" class="text-red-600 font-bold text-[11px]">Remover</button>
                    </div>
                  </div>
                  ${h.comment ? `<p class="text-[11px] text-gr-text bg-white/80 rounded-xl border border-gr-border p-2 whitespace-pre-line">${escapeHtml(h.comment)}</p>` : ''}
                  <div class="flex items-center justify-between pt-0.5">
                    <button type="button" onclick="openJournalForReading('${escapeAttrJs(h.id)}')" class="text-[10px] font-bold text-gr-teal hover:underline">
                      💬 Comentar no Diário${linkedComments > 0 ? ` (${linkedComments})` : ''}
                    </button>
                  </div>
                </div>
              `;
            }).join('')
          }
        </div>
      </div>
    `;
  }
}

export function appendDetailJournalTag(tag) {
  const inp = document.getElementById('detailNewTagsInput');
  if (!inp) return;
  const cur = parseTagList(inp.value);
  if (!cur.includes(tag)) cur.push(tag);
  inp.value = cur.map(t => `#${t}`).join(' ');
}

export async function addDetailJournalEntry() {
  const book = state.books.find(b => b.id === state.activeDetailBookId);
  if (!book) return;
  const quote = String(document.getElementById('detailNewQuoteInput')?.value || '').trim();
  const note = String(document.getElementById('detailNewNoteInput')?.value || '').trim();
  const page = Number(document.getElementById('detailNewPageInput')?.value) || 0;
  const tags = parseTagList(document.getElementById('detailNewTagsInput')?.value || '');
  const date = document.getElementById('detailNewDateInput')?.value || getLocalTodayISO();
  const readingSel = document.getElementById('detailNewJournalReadingSelect');
  const readingId = readingSel?.value || '';
  const readingLabel = readingId ? (readingSel.options[readingSel.selectedIndex]?.text || '') : '';
  if (!quote && !note) {
    showToast('Digite uma citação ou anotação.');
    return;
  }
  if (!Array.isArray(book.journalEntries)) book.journalEntries = [];
  book.journalEntries.unshift({ id: generateLocalId('j'), date, quote, note, page, tags, readingId, readingLabel });
  book.updatedAt = Date.now();
  await persistBookToCloud(book);
  renderBookDetailBody();
  renderRecallQuoteCard();
  showToast('Registro adicionado ao diário!');
}

export async function deleteDetailJournalEntry(bookId, entryId) {
  const book = state.books.find(b => b.id === bookId);
  if (!book || !Array.isArray(book.journalEntries)) return;
  book.journalEntries = book.journalEntries.filter(e => e.id !== entryId);
  book.updatedAt = Date.now();
  await persistBookToCloud(book);
  if (state.activeDetailBookId === bookId) renderBookDetailBody();
  renderRecallQuoteCard();
}

export async function addDetailReadingRecord() {
  const book = state.books.find(b => b.id === state.activeDetailBookId);
  if (!book) return;
  const startDate = document.getElementById('detailNewReadStartDate')?.value || '';
  const endDate = document.getElementById('detailNewReadEndDate')?.value || getLocalTodayISO();
  const rating = Math.min(5, Math.max(0, Number(document.getElementById('detailNewReadRating')?.value) || 0));
  const format = document.getElementById('detailNewReadFormat')?.value || book.format || 'fisico';
  const comment = String(document.getElementById('detailNewReadComment')?.value || '').trim();
  if (!Array.isArray(book.readingHistory)) book.readingHistory = [];
  book.readingHistory.push({
    id: generateLocalId('read'),
    startDate,
    endDate,
    pages: Number(book.pages) || 0,
    rating,
    format,
    comment
  });
  book.status = 'read';
  if (startDate) book.startDate = startDate;
  book.readDate = endDate;
  if (rating > 0) book.rating = rating;
  if (Number(book.pages) > 0) {
    book.currentPage = Number(book.pages);
    book.currentPercent = 100;
  }
  book.updatedAt = Date.now();
  await persistBookToCloud(book);
  renderBookDetailBody();
  renderBooks();
  showToast('Leitura registrada!');
}

export function editDetailReadingRecord(recordId) {
  editingReadingId = recordId;
  renderBookDetailBody();
}

export function cancelEditDetailReadingRecord() {
  editingReadingId = null;
  renderBookDetailBody();
}

export async function saveEditDetailReadingRecord(bookId, recordId) {
  const book = state.books.find(b => b.id === bookId);
  if (!book || !Array.isArray(book.readingHistory)) return;
  const idx = book.readingHistory.findIndex(h => h.id === recordId);
  if (idx < 0) return;

  const startDate = document.getElementById('editReadStartDate')?.value || '';
  const endDate = document.getElementById('editReadEndDate')?.value || '';
  const pages = Math.max(0, Number(document.getElementById('editReadPages')?.value) || 0);
  const rating = Math.min(5, Math.max(0, Number(document.getElementById('editReadRating')?.value) || 0));
  const format = document.getElementById('editReadFormat')?.value || book.format || 'fisico';
  const comment = String(document.getElementById('editReadComment')?.value || '').trim();

  book.readingHistory[idx] = {
    ...book.readingHistory[idx],
    startDate,
    endDate,
    pages,
    rating,
    format,
    comment
  };

  // Se for a leitura mais recente do histórico, mantém os campos principais do livro sincronizados
  if (idx === book.readingHistory.length - 1) {
    book.startDate = startDate;
    if (endDate) book.readDate = endDate;
    if (rating > 0) book.rating = rating;
    if (pages > 0 && !book.pages) book.pages = pages;
    book.format = format;
    const ratingEl = document.getElementById('detailRatingDisplay');
    if (ratingEl) ratingEl.innerHTML = renderStarRatingHtml(book.rating);
  }

  book.updatedAt = Date.now();
  editingReadingId = null;
  await persistBookToCloud(book);
  renderBookDetailBody();
  renderBooks();
  showToast('Leitura atualizada!');
}

export function openJournalForReading(readingId) {
  preselectedJournalReadingId = readingId || '';
  switchDetailTab('journal');
  document.getElementById('detailNewNoteInput')?.focus();
}

export async function deleteDetailReadingRecord(bookId, recordId) {
  const book = state.books.find(b => b.id === bookId);
  if (!book || !Array.isArray(book.readingHistory)) return;
  book.readingHistory = book.readingHistory.filter(h => h.id !== recordId);
  book.updatedAt = Date.now();
  await persistBookToCloud(book);
  renderBookDetailBody();
  renderBooks();
}

export function openQuickProgressModal(bookId) {
  const book = state.books.find(b => b.id === bookId);
  if (!book) return;
  state.activeQuickProgressBookId = bookId;

  document.getElementById('quickProgressTitle').textContent = book.title || 'Atualizar Progresso';
  document.getElementById('quickProgressNoteInput').value = '';

  const total = Number(book.pages) || 0;
  const curPage = Number(book.currentPage) || 0;
  const curPct = total > 0 ? Math.min(100, Math.round((curPage / total) * 100)) : (Number(book.currentPercent) || 0);

  document.getElementById('quickProgressPageInput').value = curPage;
  document.getElementById('quickProgressPercentInput').value = curPct;
  document.getElementById('quickProgressTotalPagesHint').textContent = total > 0 ? `de ${total} págs` : 'total não informado';
  document.getElementById('quickProgressMirrorHint').textContent = `${curPct}% concluído`;
  document.getElementById('quickProgressNoTotalBox')?.classList.toggle('hidden', total > 0);
  if (document.getElementById('quickProgressCustomTotalInput')) {
    document.getElementById('quickProgressCustomTotalInput').value = total || '';
  }

  document.getElementById('quickProgressModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeQuickProgressModal() {
  document.getElementById('quickProgressModal')?.classList.add('hidden');
  state.activeQuickProgressBookId = null;
}

export function getQuickProgressTotalPages() {
  const book = state.books.find(b => b.id === state.activeQuickProgressBookId);
  const custom = Number(document.getElementById('quickProgressCustomTotalInput')?.value) || 0;
  return custom > 0 ? custom : (Number(book?.pages) || 0);
}

export function syncQuickProgressFromPage() {
  const total = getQuickProgressTotalPages();
  const page = Math.max(0, Number(document.getElementById('quickProgressPageInput')?.value) || 0);
  const pct = total > 0 ? Math.min(100, Math.round((page / total) * 100)) : 0;
  document.getElementById('quickProgressPercentInput').value = pct;
  document.getElementById('quickProgressMirrorHint').textContent = `${pct}% concluído`;
}

export function syncQuickProgressFromPercent() {
  const total = getQuickProgressTotalPages();
  const pct = Math.min(100, Math.max(0, Number(document.getElementById('quickProgressPercentInput')?.value) || 0));
  document.getElementById('quickProgressMirrorHint').textContent = `${pct}% concluído`;
  if (total > 0) {
    document.getElementById('quickProgressPageInput').value = Math.round((pct / 100) * total);
  }
}

export function onQuickCustomTotalChange() {
  const total = getQuickProgressTotalPages();
  document.getElementById('quickProgressTotalPagesHint').textContent = total > 0 ? `de ${total} págs` : 'total não informado';
  syncQuickProgressFromPage();
}

export function adjustQuickProgress(delta) {
  const inp = document.getElementById('quickProgressPageInput');
  if (!inp) return;
  const total = getQuickProgressTotalPages();
  let next = Math.max(0, (Number(inp.value) || 0) + delta);
  if (total > 0) next = Math.min(total, next);
  inp.value = next;
  syncQuickProgressFromPage();
}

export async function saveQuickProgress() {
  const book = state.books.find(b => b.id === state.activeQuickProgressBookId);
  if (!book) return;
  const total = getQuickProgressTotalPages();
  const curPage = Math.max(0, Number(document.getElementById('quickProgressPageInput')?.value) || 0);
  const curPct = Math.min(100, Math.max(0, Number(document.getElementById('quickProgressPercentInput')?.value) || 0));
  const note = String(document.getElementById('quickProgressNoteInput')?.value || '').trim();

  if (total > 0) book.pages = total;
  book.currentPage = curPage;
  book.currentPercent = curPct;
  book.updatedAt = Date.now();

  if (note) {
    if (!Array.isArray(book.journalEntries)) book.journalEntries = [];
    book.journalEntries.unshift({
      id: generateLocalId('j'),
      date: getLocalTodayISO(),
      quote: '',
      note,
      page: curPage,
      tags: ['progresso']
    });
  }

  if ((total > 0 && curPage >= total) || curPct >= 100) {
    book.status = 'read';
    book.readDate = getLocalTodayISO();
    if (!Array.isArray(book.readingHistory)) book.readingHistory = [];
    book.readingHistory.push({
      id: generateLocalId('read'),
      startDate: book.startDate || '',
      endDate: book.readDate,
      pages: Number(book.pages) || 0,
      rating: book.rating || 0,
      format: book.format || 'fisico',
      comment: ''
    });
    showToast(`Parabéns! "${book.title}" marcado como Lido!`);
  } else {
    showToast('Progresso atualizado!');
  }

  await persistBookToCloud(book);
  closeQuickProgressModal();
  if (state.activeDetailBookId === book.id) renderBookDetailBody();
  renderBooks();
}
