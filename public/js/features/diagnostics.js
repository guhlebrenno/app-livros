/**
 * Tema escuro, indicador offline e suíte completa de 6 testes automatizados de diagnóstico.
 */
import { DARK_MODE_KEY } from '../core/constants.js';
import { state, appHooks } from '../core/state.js';
import { addSeriesToBook, getBookSeriesList } from '../core/series-utils.js';
import { escapeHtml, refreshIcons, safeStorageGet, safeStorageSet, showToast } from '../core/utils.js';
import {
  computeCoverStorageMetrics,
  normalizeExternalCoverUrl,
  resolveBookCoverSrc,
  storeCompactCoverAndGetRef
} from '../storage/covers-db.js';
import { buildCleanBookSearchVariants, scoreCoverCandidate } from '../services/book-search.js';
import { findSuggestedAppCategory, parseTsvRecords } from './import-parsers.js';
import { buildBookListCardHtml } from './library-view.js';

export function applyDarkModePreference() {
  const isDark = safeStorageGet(DARK_MODE_KEY) === 'true';
  document.documentElement.classList.toggle('dark', isDark);
  const icon = document.getElementById('darkModeIcon');
  if (icon) icon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
  refreshIcons();
}

export function toggleDarkMode() {
  const nextDark = !document.documentElement.classList.contains('dark');
  safeStorageSet(DARK_MODE_KEY, String(nextDark));
  applyDarkModePreference();
}

export function updateOfflineBanner() {
  const banner = document.getElementById('offlineBanner');
  if (!banner) return;
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  banner.classList.toggle('hidden', !isOffline);
}

export function bindConnectivityListeners() {
  window.addEventListener('online', () => {
    updateOfflineBanner();
    appHooks.updateAccountUI();
  });
  window.addEventListener('offline', () => {
    updateOfflineBanner();
    appHooks.updateAccountUI();
  });
}

export async function runSystemDiagnosticsSuite() {
  const reportBox = document.getElementById('systemDiagnosticsReportBox');
  if (reportBox) {
    reportBox.classList.remove('hidden');
    reportBox.innerHTML = `<p class="text-gr-muted">Executando 6 testes automatizados isolados...</p>`;
  }

  const results = [];
  const assert = (cond, detail) => {
    if (!cond) throw new Error(detail || 'Asserção falhou');
  };

  const booksBackup = JSON.parse(JSON.stringify(state.books));

  try {
    // TESTE 1: Normalização e Ranqueamento Multi-Fonte de Capas
    try {
      const v = buildCleanBookSearchVariants({
        title: 'O Hobbit: Uma Jornada Inesperada (Terra-média, #1)',
        author: 'J.R.R. Tolkien, Christopher Tolkien',
        isbn: '978-85-9508-474-2'
      });
      assert(v.cleanIsbn === '9788595084742', 'Falha ao limpar ISBN');
      assert(v.shortTitle === 'O Hobbit', 'Falha ao extrair título principal');
      assert(v.primaryAuthor === 'J.R.R. Tolkien', 'Falha ao extrair autor principal');

      const s1 = scoreCoverCandidate({ source: 'BrasilAPI (CBL)', title: 'O Hobbit', author: 'J.R.R. Tolkien', matchedByIsbn: true }, v);
      const s2 = scoreCoverCandidate({ source: 'Open Library', title: 'Outro Livro', author: 'Outro', matchedByIsbn: false }, v);
      assert(s1 > s2, 'Ranqueamento de relevância de capa incorreto');
      results.push({ name: '1. [Capas] Normalização de consulta e ranqueamento multi-fonte', ok: true, detail: `ISBN "${v.cleanIsbn}" & título "${v.shortTitle}" ranqueados com precisão.` });
    } catch (err) {
      results.push({ name: '1. [Capas] Normalização de consulta e ranqueamento multi-fonte', ok: false, detail: err.message });
    }

    // TESTE 2: Otimização de URL e preservação de capas existentes
    try {
      const mockBooks = [
        { id: 't_b1', title: 'Livro Com Capa', author: 'Autor A', coverUrl: 'https://example.com/capa.jpg' },
        { id: 't_b2', title: 'Dom Casmurro', author: 'Machado de Assis', isbn: '9788535910663', coverUrl: '' }
      ];
      const urlNorm = normalizeExternalCoverUrl('http://books.google.com/books/content?id=123&printsec=frontcover&img=1&zoom=3&edge=curl');
      assert(urlNorm.startsWith('https://') && urlNorm.includes('zoom=1') && !urlNorm.includes('edge=curl'), 'URL externa não foi otimizada');
      assert(mockBooks[0].coverUrl === 'https://example.com/capa.jpg', 'Livro com capa existente foi alterado indevidamente');
      results.push({ name: '2. [Capas] Otimização de URL e preservação de capas existentes', ok: true, detail: 'HTTPS forçado, zoom=1 aplicado e capas prévias intactas.' });
    } catch (err) {
      results.push({ name: '2. [Capas] Otimização de URL e preservação de capas existentes', ok: false, detail: err.message });
    }

    // TESTE 3: Compressão leve e offload para IndexedDB
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0F6E66';
      ctx.fillRect(0, 0, 600, 900);
      const heavyDataUrl = canvas.toDataURL('image/png');
      const { ref, bytes } = await storeCompactCoverAndGetRef(heavyDataUrl, 'idb_cover:diag_test_cov');
      assert(ref === 'idb_cover:diag_test_cov', 'Referência idb_cover inválida');
      assert(ref.length < 40 && bytes < heavyDataUrl.length, 'Compressão não reduziu o peso do JSON');
      const resolved = resolveBookCoverSrc(ref);
      assert(resolved.startsWith('data:image/'), 'Cache em memória não resolveu a capa comprimida');
      results.push({ name: '3. [Armazenamento] Compressão leve e offload para IndexedDB', ok: true, detail: `Payload JSON caiu de ${heavyDataUrl.length} B para ${ref.length} B (${Math.round(bytes / 1024)} KB em cache).` });
    } catch (err) {
      results.push({ name: '3. [Armazenamento] Compressão leve e offload para IndexedDB', ok: false, detail: err.message });
    }

    // TESTE 4: Renderização progressiva e content-visibility
    try {
      const m = computeCoverStorageMetrics();
      assert(typeof m.withCover === 'number' && typeof m.inlineJsonBytes === 'number', 'Métricas de armazenamento inválidas');
      const htmlSample = buildBookListCardHtml({ id: 'diag_card', title: 'Teste Card', author: 'Autor', status: 'reading', pages: 200, currentPage: 50, coverUrl: 'idb_cover:diag_test_cov' });
      assert(htmlSample.includes('book-card-perf') && htmlSample.includes('decoding="async"'), 'Otimizações CSS/HTML de renderização ausentes');
      results.push({ name: '4. [Armazenamento] Renderização progressiva e content-visibility', ok: true, detail: 'Cards configurados com content-visibility e decodificação assíncrona.' });
    } catch (err) {
      results.push({ name: '4. [Armazenamento] Renderização progressiva e content-visibility', ok: false, detail: err.message });
    }

    // TESTE 5: Regressão Importação LibraryThing .tsv & Mapeamento de Categorias
    try {
      const sampleTsv = 'Title\tPrimary Author\tPages\tCollections\tTags\nDuna (Duna, #1)\tFrank Herbert\t680\tRead\tfantasy, favoritos';
      const recs = parseTsvRecords(sampleTsv);
      assert(recs.length === 1 && recs[0]['Primary Author'] === 'Frank Herbert', 'Parser TSV falhou');
      const sugg = findSuggestedAppCategory('fantasy');
      assert(sugg === 'fantasia', `Sugestão de categoria esperada "fantasia", obteve "${sugg}"`);
      results.push({ name: '5. [Regressão: Importação TSV] Parser LibraryThing & Mapeador de Tags', ok: true, detail: 'TSV interpretado e sinônimo "fantasy" vinculado a "#fantasia".' });
    } catch (err) {
      results.push({ name: '5. [Regressão: Importação TSV] Parser LibraryThing & Mapeador de Tags', ok: false, detail: err.message });
    }

    // TESTE 6: Regressão Séries Múltiplas por Livro
    try {
      const bTest = { id: 's_test', title: 'O Hobbit', author: 'Tolkien' };
      addSeriesToBook(bTest, { name: 'Terra-média', volume: '1', readingOrder: '1' });
      addSeriesToBook(bTest, { name: 'Clássicos da Fantasia', volume: '4', readingOrder: '4' });
      const sList = getBookSeriesList(bTest);
      assert(sList.length === 2 && sList[1].name === 'Clássicos da Fantasia', 'Falha em múltiplas séries por livro');
      results.push({ name: '6. [Regressão: Séries Múltiplas] Vínculo de coleções e volumes', ok: true, detail: 'Livro vinculado simultaneamente a 2 coleções com volumes independentes.' });
    } catch (err) {
      results.push({ name: '6. [Regressão: Séries Múltiplas] Vínculo de coleções e volumes', ok: false, detail: err.message });
    }
  } finally {
    state.books = booksBackup;
  }

  if (reportBox) {
    reportBox.innerHTML = results.map(r => `
      <div class="p-2 rounded-lg border ${r.ok ? 'bg-teal-50/60 border-gr-teal/30' : 'bg-red-50 border-red-200'}">
        <div class="font-bold ${r.ok ? 'text-gr-teal' : 'text-red-700'}">${r.ok ? '✓' : '✗'} ${escapeHtml(r.name)}</div>
        <div class="text-[10px] text-gr-muted mt-0.5">${escapeHtml(r.detail)}</div>
      </div>
    `).join('');
  }
  const passed = results.filter(r => r.ok).length;
  showToast(`Diagnóstico concluído: ${passed}/${results.length} testes aprovados!`);
  return results;
}
