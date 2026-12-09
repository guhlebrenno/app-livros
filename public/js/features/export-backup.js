/**
 * Preferências, exportação legível (.md, .txt, .csv) e backup técnico completo (.json).
 */
import { state } from '../core/state.js';
import {
  formatDateBR,
  getFormatLabel,
  getLocalTodayISO,
  getOwnershipLabel,
  getStatusBadgeInfo,
  showToast
} from '../core/utils.js';
import { getCoverDataFromCoversDB, isIdbCoverRef, migrateHeavyCoversToStore } from '../storage/covers-db.js';
import { applyVaultSnapshotToMemory, buildVaultSnapshot } from '../storage/vault-local.js';
import { closeBackupSyncModal, updateAccountUI } from '../services/firebase-auth.js';
import { persistBooksBatchToCloud, persistSettingsToCloud } from '../services/firebase-cloud.js';
import { getFilteredAndSortedBooks, renderBooks } from './library-view.js';

export async function setGlobalForecastWindow(val) {
  state.globalForecastWindow = val || '6m';
  await persistSettingsToCloud();
}

export function getBooksForReadableExport() {
  const scope = document.getElementById('readableExportScopeSelect')?.value || 'all';
  if (scope === 'filtered') return getFilteredAndSortedBooks();
  if (scope === 'read') return state.books.filter(b => b.status === 'read');
  if (scope === 'with-notes') return state.books.filter(b => (b.notes && b.notes.trim()) || (Array.isArray(b.journalEntries) && b.journalEntries.length > 0));
  return [...state.books];
}

export function buildReadableExportContent(mode = 'markdown') {
  const list = getBooksForReadableExport();
  const groupBy = document.getElementById('readableExportGroupSelect')?.value || 'book';
  const incReadings = document.getElementById('expIncReadings')?.checked !== false;
  const incSynopsis = document.getElementById('expIncSynopsis')?.checked !== false;
  const incJournal = document.getElementById('expIncJournal')?.checked !== false;
  const isMd = mode === 'markdown';

  const sorted = [...list].sort((a, b) => {
    if (groupBy === 'author') {
      const cmp = String(a.author || '').localeCompare(String(b.author || ''), 'pt-BR');
      if (cmp !== 0) return cmp;
    }
    return String(a.title || '').localeCompare(String(b.title || ''), 'pt-BR');
  });

  const lines = [
    isMd ? `# Meu Acervo (${sorted.length} livro(s))` : `MEU ACERVO (${sorted.length} LIVRO(S))`,
    ''
  ];

  for (const b of sorted) {
    lines.push(isMd ? `## ${b.title} — ${b.author}` : `* ${b.title} — ${b.author}`);
    if (incReadings) {
      const st = getStatusBadgeInfo(b.status).label;
      const meta = [
        `Situação: ${st}`,
        b.rating ? `Nota: ${b.rating}/5` : '',
        b.readDate ? `Lido em: ${formatDateBR(b.readDate)}` : '',
        b.pages ? `${b.pages} págs` : ''
      ].filter(Boolean).join(' | ');
      lines.push(isMd ? `- ${meta}` : `  ${meta}`);
    }
    if (incSynopsis && b.notes) {
      lines.push(isMd ? `> ${b.notes}` : `  Resumo: ${b.notes}`);
    }
    if (incJournal && Array.isArray(b.journalEntries) && b.journalEntries.length > 0) {
      for (const j of b.journalEntries) {
        if (j.quote) lines.push(isMd ? `- *"${j.quote}"*${j.page ? ` (pág. ${j.page})` : ''}` : `  "${j.quote}"${j.page ? ` (pág. ${j.page})` : ''}`);
        if (j.note) lines.push(isMd ? `  - Nota: ${j.note}` : `  Nota: ${j.note}`);
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function buildCsvExportContent() {
  const list = getBooksForReadableExport();
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['Título', 'Autor', 'Situação', 'Nota', 'Páginas', 'Formato', 'Local', 'Posse', 'Editora', 'ISBN', 'Data Conclusão', 'Tags'];
  const rows = list.map(b => [
    esc(b.title),
    esc(b.author),
    esc(getStatusBadgeInfo(b.status).label),
    esc(b.rating || ''),
    esc(b.pages || ''),
    esc(getFormatLabel(b.format)),
    esc(b.location || ''),
    esc(getOwnershipLabel(b.ownership)),
    esc(b.publisher || ''),
    esc(b.isbn || ''),
    esc(b.readDate || ''),
    esc((b.shelves || []).join(', '))
  ].join(','));
  return [header.join(','), ...rows].join('\n');
}

export function triggerTextFileDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportReadableMarkdown() {
  triggerTextFileDownload(buildReadableExportContent('markdown'), `meu_acervo_${getLocalTodayISO()}.md`, 'text/markdown;charset=utf-8');
}

export function exportReadableText() {
  triggerTextFileDownload(buildReadableExportContent('text'), `meu_acervo_${getLocalTodayISO()}.txt`, 'text/plain;charset=utf-8');
}

export function exportBackupCSV() {
  triggerTextFileDownload(buildCsvExportContent(), `meu_acervo_${getLocalTodayISO()}.csv`, 'text/csv;charset=utf-8');
}

export function copyReadableMarkdownToClipboard() {
  const ta = document.createElement('textarea');
  ta.value = buildReadableExportContent('markdown');
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast('Resumo em Markdown copiado!');
}

export async function exportBackupJSON() {
  const snap = buildVaultSnapshot();
  for (const b of snap.books) {
    if (isIdbCoverRef(b.coverUrl)) {
      const dataUrl = await getCoverDataFromCoversDB(b.coverUrl);
      if (dataUrl) b.coverUrl = dataUrl;
    }
  }
  triggerTextFileDownload(JSON.stringify(snap, null, 2), `meu_acervo_backup_${getLocalTodayISO()}.json`, 'application/json;charset=utf-8');
}

export function copyBackupJSONToClipboard() {
  const ta = document.createElement('textarea');
  ta.value = JSON.stringify(buildVaultSnapshot());
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast('Backup JSON copiado!');
}

export function handleRestoreBackupJSON(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    await processBackupJsonContent(String(reader.result || ''));
  };
  reader.readAsText(file, 'UTF-8');
}

export async function restoreBackupFromPastedJSON() {
  const raw = document.getElementById('pasteBackupJsonInput')?.value || '';
  await processBackupJsonContent(raw);
}

export async function processBackupJsonContent(raw) {
  try {
    const parsed = JSON.parse(String(raw || '').trim());
    if (!parsed || !Array.isArray(parsed.books)) {
      showToast('Arquivo de backup inválido.');
      return;
    }
    applyVaultSnapshotToMemory(parsed);
    await migrateHeavyCoversToStore(false);
    await persistSettingsToCloud();
    await persistBooksBatchToCloud(state.books);
    closeBackupSyncModal();
    renderBooks();
    updateAccountUI();
    showToast(`Backup restaurado (${state.books.length} livro(s))!`);
  } catch (e) {
    showToast('Erro ao ler o arquivo JSON.');
  }
}
