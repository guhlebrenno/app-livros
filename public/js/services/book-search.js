/**
 * Motor inteligente de pesquisa de capas/edições (BrasilAPI, Google Books, Open Library, Amazon BR)
 * e leitor de código de barras ISBN via câmera (ZXing).
 */
import { state, appHooks } from '../core/state.js';
import { addSeriesToBook } from '../core/series-utils.js';
import {
  escapeAttrJs,
  escapeHtml,
  generateLocalId,
  normalizeText,
  refreshIcons,
  showToast
} from '../core/utils.js';
import {
  getCoverThumbHtml,
  normalizeExternalCoverUrl,
  updateCoverStorageStatsUI
} from '../storage/covers-db.js';
import { persistBookToCloud, persistBooksBatchToCloud } from './firebase-cloud.js';
import {
  extractHintsFromUrl,
  fetchPageHtmlViaCorsProxy,
  getBookExtractorBookmarkletCode,
  getSiteLabel,
  isSupportedBookPageUrl,
  parseBookHtml,
  parsePastedBookPageContent
} from './page-importer.js';

export function buildCleanBookSearchVariants({ title, author, isbn }) {
  const cleanIsbn = String(isbn || '').replace(/[^0-9Xx]/g, '');
  const rawTitle = String(title || '').trim();
  const shortTitle = rawTitle
    .replace(/\([^)]*\)/g, ' ')
    .split(/[:—–-]/)[0]
    .replace(/\s+/g, ' ')
    .trim();
  const primaryAuthor = String(author || '')
    .split(/[,;&/]/)[0]
    .replace(/\s+/g, ' ')
    .trim();

  return { cleanIsbn, rawTitle, shortTitle, primaryAuthor };
}

export function scoreCoverCandidate(candidate, { cleanIsbn, shortTitle, primaryAuthor }) {
  let score = 0;
  if (candidate.matchedByIsbn && cleanIsbn) score += 100;
  if (candidate.source === 'BrasilAPI (CBL)') score += 45;
  if (candidate.source === 'Google Books') score += 30;
  if (candidate.source === 'Open Library') score += 20;

  const candTitle = normalizeText(candidate.title || '');
  const targetTitle = normalizeText(shortTitle);
  if (targetTitle && candTitle) {
    if (candTitle === targetTitle) score += 40;
    else if (candTitle.includes(targetTitle) || targetTitle.includes(candTitle)) score += 22;
  }

  const candAuthor = normalizeText(candidate.author || '');
  const targetAuthor = normalizeText(primaryAuthor);
  if (targetAuthor && candAuthor && (candAuthor.includes(targetAuthor) || targetAuthor.includes(candAuthor))) {
    score += 25;
  }
  return score;
}

export function checkOpenLibraryDirectIsbnCover(cleanIsbn) {
  return new Promise((resolve) => {
    if (!cleanIsbn || (cleanIsbn.length !== 10 && cleanIsbn.length !== 13)) return resolve(null);
    const url = `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(cleanIsbn)}-M.jpg?default=false`;
    const img = new Image();
    const timer = setTimeout(() => { img.src = ''; resolve(null); }, 4500);
    img.onload = () => {
      clearTimeout(timer);
      if ((img.naturalWidth || 0) > 10 && (img.naturalHeight || 0) > 10) {
        resolve({
          url: `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(cleanIsbn)}-M.jpg`,
          source: 'Open Library (ISBN)',
          title: '',
          author: '',
          matchedByIsbn: true
        });
      } else {
        resolve(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

export async function searchOnlineCoversMultiSource({ title = '', author = '', isbn = '', query = '' } = {}) {
  const variants = buildCleanBookSearchVariants({
    title: title || query,
    author,
    isbn: isbn || (/^[0-9Xx-]{10,17}$/.test(String(query || '').trim()) ? query : '')
  });
  const { cleanIsbn, rawTitle, shortTitle, primaryAuthor } = variants;
  const tasks = [];

  if (cleanIsbn.length === 10 || cleanIsbn.length === 13) {
    tasks.push(
      fetch(`https://brasilapi.com.br/api/isbn/v1/${encodeURIComponent(cleanIsbn)}`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.cover_url) {
            return [{
              url: normalizeExternalCoverUrl(data.cover_url),
              source: 'BrasilAPI (CBL)',
              title: data.title || rawTitle,
              author: Array.isArray(data.authors) ? data.authors.join(', ') : (data.authors || primaryAuthor),
              matchedByIsbn: true
            }];
          }
          return [];
        }).catch(() => [])
    );

    tasks.push(checkOpenLibraryDirectIsbnCover(cleanIsbn).then(hit => hit ? [hit] : []));
  }

  const gbQueries = [];
  if (cleanIsbn) gbQueries.push({ q: `isbn:${cleanIsbn}`, byIsbn: true });
  if (shortTitle && primaryAuthor) gbQueries.push({ q: `intitle:${shortTitle}+inauthor:${primaryAuthor}`, byIsbn: false });
  const fallbackQ = [shortTitle || rawTitle, primaryAuthor].filter(Boolean).join(' ').trim();
  if (fallbackQ) gbQueries.push({ q: fallbackQ, byIsbn: false });

  for (const gqItem of gbQueries.slice(0, 2)) {
    tasks.push(
      fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(gqItem.q)}&maxResults=8`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          const items = Array.isArray(data?.items) ? data.items : [];
          const out = [];
          for (const it of items) {
            const v = it.volumeInfo || {};
            const links = v.imageLinks || {};
            const rawThumb = links.medium || links.small || links.thumbnail || links.smallThumbnail || '';
            if (!rawThumb) continue;
            out.push({
              url: normalizeExternalCoverUrl(rawThumb),
              source: 'Google Books',
              title: v.title || '',
              author: Array.isArray(v.authors) ? v.authors.join(', ') : '',
              matchedByIsbn: gqItem.byIsbn
            });
          }
          return out;
        }).catch(() => [])
    );
  }

  if (fallbackQ) {
    const olParams = new URLSearchParams();
    if (shortTitle) olParams.set('title', shortTitle);
    if (primaryAuthor) olParams.set('author', primaryAuthor);
    if (!shortTitle) olParams.set('q', fallbackQ);
    olParams.set('limit', '8');
    tasks.push(
      fetch(`https://openlibrary.org/search.json?${olParams.toString()}`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          const docs = Array.isArray(data?.docs) ? data.docs : [];
          const out = [];
          for (const d of docs) {
            if (d.cover_i) {
              out.push({
                url: `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`,
                source: 'Open Library',
                title: d.title || '',
                author: Array.isArray(d.author_name) ? d.author_name.join(', ') : '',
                matchedByIsbn: false
              });
            }
          }
          return out;
        }).catch(() => [])
    );
  }

  const results = (await Promise.all(tasks)).flat();
  const seenUrls = new Set();
  const deduped = [];
  for (const item of results) {
    const normUrl = normalizeExternalCoverUrl(item.url);
    if (!normUrl || seenUrls.has(normUrl)) continue;
    seenUrls.add(normUrl);
    deduped.push({
      ...item,
      url: normUrl,
      score: scoreCoverCandidate(item, variants)
    });
  }

  return deduped.sort((a, b) => b.score - a.score);
}

export async function findBestCoverOnline(book) {
  if (!book) return '';
  const candidates = await searchOnlineCoversMultiSource({
    title: book.title || '',
    author: book.author || '',
    isbn: book.isbn || ''
  });
  return candidates[0]?.url || '';
}

export async function runAutoFetchMissingCoversForLibrary(targetBooks = null) {
  if (state.isAutoFetchingCovers) return;
  const missing = Array.isArray(targetBooks)
    ? targetBooks.filter(b => !String(b.coverUrl || '').trim())
    : state.books.filter(b => !String(b.coverUrl || '').trim());

  if (missing.length === 0) {
    showToast('Todos os livros já possuem capa!');
    return;
  }

  state.isAutoFetchingCovers = true;
  const lbl = document.getElementById('btnAutoFetchCoversLabel');
  let processed = 0;
  let foundCount = 0;
  const updatedBooks = [];

  const updateProgressLabel = () => {
    if (lbl) lbl.textContent = `${processed}/${missing.length}`;
  };
  updateProgressLabel();

  try {
    const CONCURRENCY = 3;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(CONCURRENCY, missing.length) }, async () => {
      while (cursor < missing.length) {
        const idx = cursor++;
        const book = missing[idx];
        const bestCover = await findBestCoverOnline(book);
        processed++;
        updateProgressLabel();
        if (bestCover) {
          book.coverUrl = bestCover;
          book.updatedAt = Date.now();
          updatedBooks.push(book);
          foundCount++;
        }
      }
    });
    await Promise.all(workers);

    if (updatedBooks.length > 0) {
      await persistBooksBatchToCloud(updatedBooks);
      appHooks.renderBooks();
      updateCoverStorageStatsUI();
    }
    showToast(foundCount > 0
      ? `${foundCount} capa(s) encontrada(s) e salva(s)!`
      : 'Nenhuma capa nova encontrada para os títulos pendentes.');
  } finally {
    state.isAutoFetchingCovers = false;
    appHooks.updateMissingCoversActionButton?.();
  }
}

export async function autoFetchMissingCoversInBackground(bookList) {
  await runAutoFetchMissingCoversForLibrary(bookList);
}

export function openAmazonSelectModal() {
  state.amazonSearchResults = [];
  state.selectedAmazonEdition = null;
  document.getElementById('amazonSearchTitleInput').value = document.getElementById('bookTitleInput')?.value || '';
  document.getElementById('amazonSearchAuthorInput').value = document.getElementById('bookAuthorInput')?.value || '';
  document.getElementById('amazonSearchIsbnInput').value = document.getElementById('bookIsbnInput')?.value || '';
  document.getElementById('amazonSearchResultsBox').innerHTML = '';
  const urlInp = document.getElementById('pageImportUrlInput');
  if (urlInp) urlInp.value = '';
  const contentInp = document.getElementById('pageImportContentInput');
  if (contentInp) contentInp.value = '';
  setPageImportStatus('', 'info');
  switchOnlineModalTab('search');
  document.getElementById('amazonFieldSelectionBox')?.classList.add('hidden');
  document.getElementById('amazonModalFooter')?.classList.add('hidden');
  document.getElementById('amazonDirectLinkBanner')?.classList.add('hidden');
  document.getElementById('amazonSelectModal')?.classList.remove('hidden');
  refreshIcons();
}

export function switchOnlineModalTab(tab = 'search') {
  const isPage = tab === 'page';
  const searchPanel = document.getElementById('onlineSearchPanel');
  const pagePanel = document.getElementById('onlinePageImportPanel');
  const searchBtn = document.getElementById('onlineTab-search');
  const pageBtn = document.getElementById('onlineTab-page');

  if (searchPanel) searchPanel.classList.toggle('hidden', isPage);
  if (pagePanel) pagePanel.classList.toggle('hidden', !isPage);
  if (searchBtn) {
    searchBtn.className = isPage
      ? 'flex-1 pb-2 text-xs font-semibold border-b-2 border-transparent text-gr-muted'
      : 'flex-1 pb-2 text-xs font-bold border-b-2 border-gr-teal text-gr-teal';
  }
  if (pageBtn) {
    pageBtn.className = isPage
      ? 'flex-1 pb-2 text-xs font-bold border-b-2 border-gr-teal text-gr-teal'
      : 'flex-1 pb-2 text-xs font-semibold border-b-2 border-transparent text-gr-muted';
  }
  refreshIcons();
}

function setPageImportStatus(message, tone = 'info') {
  const box = document.getElementById('pageImportStatusBox');
  if (!box) return;
  if (!message) {
    box.className = 'hidden rounded-xl px-3 py-2 text-[11px] border';
    box.textContent = '';
    return;
  }
  const palette = tone === 'error'
    ? 'bg-red-50 border-red-200 text-red-800'
    : (tone === 'success'
      ? 'bg-teal-50 border-gr-teal/30 text-gr-teal'
      : (tone === 'warn'
        ? 'bg-amber-50 border-amber-300 text-amber-900'
        : 'bg-gr-bg border-gr-border text-gr-muted'));
  box.className = `rounded-xl px-3 py-2 text-[11px] border ${palette}`;
  box.textContent = message;
}

function renderAmazonSearchResultCards() {
  const resultsBox = document.getElementById('amazonSearchResultsBox');
  if (!resultsBox) return;
  if (!Array.isArray(state.amazonSearchResults) || state.amazonSearchResults.length === 0) {
    resultsBox.innerHTML = `<p class="text-center text-gr-muted py-6">Nenhuma edição encontrada. Tente simplificar o título, usar o botão Abrir Amazon ou a aba <strong>Ler Página / Link</strong>.</p>`;
    return;
  }
  resultsBox.innerHTML = state.amazonSearchResults.map((ed, idx) => `
    <div onclick="selectAmazonEdition(${idx})" class="bg-gr-bg hover:bg-gr-tag p-2.5 rounded-2xl border border-gr-border flex items-center gap-2.5 cursor-pointer transition">
      ${getCoverThumbHtml(ed, 'w-10 h-14')}
      <div class="min-w-0 flex-1">
        <div class="text-[9px] font-bold text-gr-teal uppercase">${escapeHtml(ed.source)}${ed.series ? ` · ${escapeHtml(ed.series)}${ed.volume ? ` #${escapeHtml(ed.volume)}` : ''}` : ''}</div>
        <div class="font-bold text-xs text-gr-brown truncate">${escapeHtml(ed.title)}</div>
        <div class="text-[11px] text-gr-muted truncate">${escapeHtml(ed.author)}${ed.pages ? ` · ${ed.pages} págs` : ''}${ed.publisher ? ` · ${escapeHtml(ed.publisher)}` : ''}</div>
      </div>
    </div>
  `).join('');
  refreshIcons();
}

export async function runPageUrlImport() {
  const rawUrl = String(document.getElementById('pageImportUrlInput')?.value || '').trim();
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
    setPageImportStatus('Cole um link válido começando com https:// (Goodreads, Amazon ou LibraryThing).', 'warn');
    return;
  }

  const hints = extractHintsFromUrl(rawUrl);
  const siteName = getSiteLabel(hints.site);
  setPageImportStatus(`Tentando ler a página do ${siteName}...`, 'info');
  const resultsBox = document.getElementById('amazonSearchResultsBox');
  if (resultsBox) resultsBox.innerHTML = '';
  document.getElementById('amazonFieldSelectionBox')?.classList.add('hidden');
  document.getElementById('amazonModalFooter')?.classList.add('hidden');

  // 1. Tenta baixar HTML via proxies CORS públicos
  const html = await fetchPageHtmlViaCorsProxy(rawUrl);
  if (html) {
    const parsed = parseBookHtml(html, rawUrl);
    if (parsed && parsed.title) {
      state.amazonSearchResults = [parsed];
      renderAmazonSearchResultCards();
      selectAmazonEdition(0);
      setPageImportStatus(`Dados extraídos com sucesso da página do ${parsed.source}! Revise os campos abaixo.`, 'success');
      return;
    }
  }

  // 2. Fallback: se a URL tinha ISBN/ASIN (ex.: Amazon), tenta buscar via APIs de livro
  if (hints.isbn) {
    setPageImportStatus(`O ${siteName} bloqueou a leitura direta da página, mas encontramos o ISBN/ASIN (${hints.isbn}) no link. Buscando nas APIs...`, 'warn');
    const searchIsbnInp = document.getElementById('amazonSearchIsbnInput');
    if (searchIsbnInp) searchIsbnInp.value = hints.isbn;
    switchOnlineModalTab('search');
    await runAmazonOnlineSearch();
    return;
  }

  // 3. Orientação clara para colar HTML, texto ou usar o bookmarklet
  setPageImportStatus(
    `O ${siteName} bloqueou a leitura automática do link (comum por proteção anti-bot). Abra o livro no navegador e cole o código-fonte HTML (Ctrl+U → Ctrl+A → Ctrl+C), o texto da página ou use o Bookmarklet abaixo.`,
    'warn'
  );
}

export function runPageContentParse() {
  const rawContent = String(document.getElementById('pageImportContentInput')?.value || '').trim();
  const rawUrl = String(document.getElementById('pageImportUrlInput')?.value || '').trim();
  if (!rawContent) {
    setPageImportStatus('Cole o HTML, o texto da página ou o JSON do Bookmarklet antes de extrair.', 'warn');
    return;
  }

  const parsed = parsePastedBookPageContent(rawContent, rawUrl);
  if (!parsed || (!parsed.title && !parsed.isbn)) {
    setPageImportStatus('Não consegui identificar os dados do livro nesse texto. Tente colar o HTML completo (Ctrl+U) ou usar o Bookmarklet.', 'error');
    return;
  }

  state.amazonSearchResults = [parsed];
  renderAmazonSearchResultCards();
  selectAmazonEdition(0);
  setPageImportStatus(`Dados extraídos de ${parsed.source}! Confira e clique em "Revisar no Formulário" ou "Salvar Direto no Acervo".`, 'success');
}

export function copyPageExtractorBookmarklet() {
  const code = getBookExtractorBookmarkletCode();
  const fallbackPrompt = () => {
    window.prompt('Copie o código do Bookmarklet abaixo e salve como favorito:', code);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(code)
      .then(() => showToast('Bookmarklet copiado! Salve como favorito no navegador.'))
      .catch(fallbackPrompt);
  } else {
    fallbackPrompt();
  }
}

export function closeAmazonSelectModal() {
  stopIsbnBarcodeScanner();
  document.getElementById('amazonSelectModal')?.classList.add('hidden');
}

export function setAmazonSearchProvider(provider) {
  state.amazonSearchProvider = provider || 'all';
  document.querySelectorAll('.amz-provider-btn').forEach(btn => {
    const active = btn.getAttribute('data-amz-provider') === state.amazonSearchProvider;
    btn.className = active
      ? 'amz-provider-btn px-2.5 py-2 rounded-xl text-[11px] font-bold bg-gr-teal text-white border border-gr-teal text-left flex items-center justify-between'
      : 'amz-provider-btn px-2.5 py-2 rounded-xl text-[11px] font-semibold bg-white text-gr-brown border border-gr-border text-left';
  });
}

export async function runAmazonOnlineSearch() {
  const title = String(document.getElementById('amazonSearchTitleInput')?.value || '').trim();
  const author = String(document.getElementById('amazonSearchAuthorInput')?.value || '').trim();
  const rawIsbnOrUrl = String(document.getElementById('amazonSearchIsbnInput')?.value || '').trim();
  const lang = document.getElementById('amazonSearchLangSelect')?.value || '';
  const resultsBox = document.getElementById('amazonSearchResultsBox');

  if (isSupportedBookPageUrl(rawIsbnOrUrl)) {
    const pageUrlInp = document.getElementById('pageImportUrlInput');
    if (pageUrlInp) pageUrlInp.value = rawIsbnOrUrl;
    switchOnlineModalTab('page');
    await runPageUrlImport();
    return;
  }

  let cleanIsbn = rawIsbnOrUrl.replace(/[^0-9Xx]/g, '');
  if (cleanIsbn.length !== 10 && cleanIsbn.length !== 13) cleanIsbn = '';
  if (!cleanIsbn && rawIsbnOrUrl) {
    const urlMatch = rawIsbnOrUrl.match(/(?:dp|product)\/([0-9]{10}|[0-9]{13})/i);
    if (urlMatch) cleanIsbn = urlMatch[1];
  }

  if (!title && !author && !cleanIsbn && !rawIsbnOrUrl) {
    showToast('Informe título, autor ou ISBN para pesquisar.');
    return;
  }

  const amzBanner = document.getElementById('amazonDirectLinkBanner');
  const amzAnchor = document.getElementById('amazonDirectSearchAnchor');
  if (amzBanner && amzAnchor) {
    const qAmz = encodeURIComponent([cleanIsbn, title, author].filter(Boolean).join(' '));
    amzAnchor.href = `https://www.amazon.com.br/s?k=${qAmz}&i=stripbooks`;
    amzBanner.classList.remove('hidden');
  }

  if (resultsBox) resultsBox.innerHTML = `<p class="text-center text-gr-muted py-6">Buscando edições...</p>`;

  const provider = state.amazonSearchProvider;
  const tasks = [];

  if (cleanIsbn && (provider === 'all' || provider === 'brasilapi' || provider === 'amazon')) {
    tasks.push(
      fetch(`https://brasilapi.com.br/api/isbn/v1/${encodeURIComponent(cleanIsbn)}`)
        .then(r => r.ok ? r.json() : null)
        .then(d => d ? [{
          source: 'BrasilAPI (CBL)',
          title: d.title || '',
          author: Array.isArray(d.authors) ? d.authors.join(', ') : (d.authors || ''),
          pages: Number(d.page_count) || 0,
          isbn: d.isbn || cleanIsbn,
          publisher: d.publisher || '',
          coverUrl: normalizeExternalCoverUrl(d.cover_url || ''),
          format: /ebook|kindle/i.test(String(d.format || '')) ? 'ebook' : 'fisico',
          notes: d.synopsis || ''
        }] : []).catch(() => [])
    );
  }

  if (provider === 'all' || provider === 'google' || provider === 'amazon') {
    const qParts = [];
    if (cleanIsbn) qParts.push(`isbn:${cleanIsbn}`);
    if (title) qParts.push(`intitle:${title}`);
    if (author) qParts.push(`inauthor:${author}`);
    const qStr = qParts.join('+') || rawIsbnOrUrl;
    const langParam = lang ? `&langRestrict=${encodeURIComponent(lang)}` : '';
    tasks.push(
      fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(qStr)}${langParam}&maxResults=12`)
        .then(r => r.ok ? r.json() : null)
        .then(d => (Array.isArray(d?.items) ? d.items : []).map(it => {
          const v = it.volumeInfo || {};
          const ids = Array.isArray(v.industryIdentifiers) ? v.industryIdentifiers : [];
          const isbn13 = ids.find(x => x.type === 'ISBN_13')?.identifier || ids[0]?.identifier || cleanIsbn;
          const links = v.imageLinks || {};
          return {
            source: 'Google Books',
            title: v.title || '',
            author: Array.isArray(v.authors) ? v.authors.join(', ') : '',
            pages: Number(v.pageCount) || 0,
            isbn: isbn13 || '',
            publisher: v.publisher || '',
            coverUrl: normalizeExternalCoverUrl(links.thumbnail || links.smallThumbnail || ''),
            format: it.saleInfo?.isEbook ? 'ebook' : 'fisico',
            notes: v.description || ''
          };
        })).catch(() => [])
    );
  }

  if (provider === 'all' || provider === 'openlibrary') {
    const qStr = [cleanIsbn, title, author].filter(Boolean).join(' ');
    if (qStr) {
      tasks.push(
        fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(qStr)}&limit=8`)
          .then(r => r.ok ? r.json() : null)
          .then(d => (Array.isArray(d?.docs) ? d.docs : []).map(doc => ({
            source: 'Open Library',
            title: doc.title || '',
            author: Array.isArray(doc.author_name) ? doc.author_name.join(', ') : '',
            pages: Number(doc.number_of_pages_median) || 0,
            isbn: Array.isArray(doc.isbn) ? doc.isbn[0] : cleanIsbn,
            publisher: Array.isArray(doc.publisher) ? doc.publisher[0] : '',
            coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : '',
            format: 'fisico',
            notes: ''
          }))).catch(() => [])
      );
    }
  }

  state.amazonSearchResults = (await Promise.all(tasks)).flat().filter(x => x.title);
  renderAmazonSearchResultCards();
}

export function selectAmazonEdition(idx) {
  const ed = state.amazonSearchResults[idx];
  if (!ed) return;
  state.selectedAmazonEdition = ed;
  document.getElementById('lblImpPages').textContent = ed.pages ? `Páginas (${ed.pages})` : 'Páginas';
  document.getElementById('lblImpIsbn').textContent = ed.isbn ? `ISBN (${ed.isbn})` : 'ISBN';

  const seriesRow = document.getElementById('impFieldSeriesRow');
  const seriesLbl = document.getElementById('lblImpSeries');
  if (seriesRow && seriesLbl) {
    if (ed.series) {
      seriesLbl.textContent = `Série (${ed.series}${ed.volume ? ` #${ed.volume}` : ''})`;
      seriesRow.classList.remove('hidden');
      const chk = document.getElementById('impFieldSeries');
      if (chk) chk.checked = true;
    } else {
      seriesRow.classList.add('hidden');
    }
  }

  const productLink = document.getElementById('amazonSelectedProductLink');
  if (productLink) {
    if (ed.sourceUrl) {
      productLink.href = ed.sourceUrl;
      productLink.classList.remove('hidden');
    } else {
      productLink.classList.add('hidden');
    }
  }

  document.getElementById('amazonFieldSelectionBox')?.classList.remove('hidden');
  document.getElementById('amazonModalFooter')?.classList.remove('hidden');
  refreshIcons();
}

export function applyAmazonSelectionToForm() {
  if (!state.selectedAmazonEdition) return;
  const ed = state.selectedAmazonEdition;
  const isFormOpen = !document.getElementById('bookFormModal')?.classList.contains('hidden');
  if (!isFormOpen) appHooks.openNewBookFormModal();

  if (document.getElementById('impFieldTitle')?.checked && ed.title) document.getElementById('bookTitleInput').value = ed.title;
  if (document.getElementById('impFieldAuthor')?.checked && ed.author) document.getElementById('bookAuthorInput').value = ed.author;
  if (document.getElementById('impFieldPages')?.checked && ed.pages) document.getElementById('bookPagesInput').value = ed.pages;
  if (document.getElementById('impFieldIsbn')?.checked && ed.isbn) document.getElementById('bookIsbnInput').value = ed.isbn;
  if (document.getElementById('impFieldPublisher')?.checked && ed.publisher) document.getElementById('bookPublisherInput').value = ed.publisher;
  if (document.getElementById('impFieldFormat')?.checked && ed.format) document.getElementById('bookFormatSelect').value = ed.format;
  if (document.getElementById('impFieldNotes')?.checked && ed.notes) document.getElementById('bookNotesInput').value = ed.notes;
  if (document.getElementById('impFieldCover')?.checked && ed.coverUrl) appHooks.updateCoverPreview?.(ed.coverUrl);

  if (state.pendingSeriesForOnlineImport) {
    state.formSeriesRowsState = [{ name: state.pendingSeriesForOnlineImport, volume: '1', readingOrder: '1' }];
    appHooks.renderFormSeriesRows();
    state.pendingSeriesForOnlineImport = '';
  } else if (document.getElementById('impFieldSeries')?.checked && ed.series) {
    state.formSeriesRowsState = [{ name: ed.series, volume: ed.volume || '', readingOrder: ed.volume || '' }];
    appHooks.renderFormSeriesRows();
  }

  closeAmazonSelectModal();
  showToast('Dados preenchidos no formulário!');
}

export async function saveAmazonEditionDirectly() {
  if (!state.selectedAmazonEdition) return;
  const ed = state.selectedAmazonEdition;
  const now = Date.now();
  const bookObj = {
    id: generateLocalId('book'),
    title: document.getElementById('impFieldTitle')?.checked ? (ed.title || 'Sem título') : 'Sem título',
    author: document.getElementById('impFieldAuthor')?.checked ? (ed.author || 'Autor desconhecido') : 'Autor desconhecido',
    pages: document.getElementById('impFieldPages')?.checked ? (Number(ed.pages) || 0) : 0,
    isbn: document.getElementById('impFieldIsbn')?.checked ? (ed.isbn || '') : '',
    publisher: document.getElementById('impFieldPublisher')?.checked ? (ed.publisher || '') : '',
    coverUrl: document.getElementById('impFieldCover')?.checked ? (ed.coverUrl || '') : '',
    format: document.getElementById('impFieldFormat')?.checked ? (ed.format || 'fisico') : 'fisico',
    notes: document.getElementById('impFieldNotes')?.checked ? (ed.notes || '') : '',
    location: state.locations[0] || 'Em Casa',
    ownership: 'pessoal',
    status: 'to-read',
    shelves: [],
    impressions: [],
    dataSource: ed.site && ed.site !== 'unknown' ? ed.site : 'online',
    createdAt: now,
    updatedAt: now
  };
  if (state.pendingSeriesForOnlineImport) {
    addSeriesToBook(bookObj, { name: state.pendingSeriesForOnlineImport, volume: '1', readingOrder: '1' });
    state.pendingSeriesForOnlineImport = '';
  } else if (document.getElementById('impFieldSeries')?.checked && ed.series) {
    addSeriesToBook(bookObj, { name: ed.series, volume: ed.volume || '', readingOrder: ed.volume || '' });
  }
  state.books.unshift(bookObj);
  await persistBookToCloud(bookObj);
  closeAmazonSelectModal();
  appHooks.renderBooks();
  appHooks.updateAccountUI();
  showToast(`"${bookObj.title}" salvo no acervo!`);
}

export async function startIsbnBarcodeScanner() {
  const container = document.getElementById('isbnScannerContainer');
  const videoEl = document.getElementById('isbnScannerVideo');
  if (!container || !videoEl) return;
  if (!window.ZXing?.BrowserMultiFormatReader) {
    showToast('Leitor de código de barras indisponível offline.');
    return;
  }
  container.classList.remove('hidden');
  try {
    state.isbnScannerReader = new window.ZXing.BrowserMultiFormatReader();
    await state.isbnScannerReader.decodeFromConstraints(
      { video: { facingMode: 'environment' } },
      videoEl,
      (result) => {
        if (result?.text) {
          document.getElementById('amazonSearchIsbnInput').value = result.text;
          stopIsbnBarcodeScanner();
          runAmazonOnlineSearch();
        }
      }
    );
  } catch (e) {
    stopIsbnBarcodeScanner();
    showToast('Não foi possível acessar a câmera.');
  }
}

export function stopIsbnBarcodeScanner() {
  try {
    if (state.isbnScannerReader) {
      state.isbnScannerReader.reset();
      state.isbnScannerReader = null;
    }
  } catch (e) {}
  document.getElementById('isbnScannerContainer')?.classList.add('hidden');
}
