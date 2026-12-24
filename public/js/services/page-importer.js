/**
 * Importador de metadados de livros a partir de páginas do Goodreads, Amazon (BR/COM) e LibraryThing.
 * Suporta:
 *  - URL da página (identifica site, extrai ASIN/ISBN da URL e tenta buscar via proxies CORS públicos)
 *  - HTML completo da página (JSON-LD Schema.org, OpenGraph, meta tags e seletores específicos de cada site)
 *  - Texto copiado da página (fallback para celular/desktop quando não há HTML completo)
 */

import { normalizeExternalCoverUrl } from '../storage/covers-db.js';

export function detectSiteFromUrl(urlOrText = '') {
  const s = String(urlOrText || '');
  if (/goodreads\.com/i.test(s)) return 'goodreads';
  if (/amazon\.[a-z.]+/i.test(s)) return 'amazon';
  if (/librarything\.(?:com|pt|es|fr)/i.test(s)) return 'librarything';
  return 'unknown';
}

export function getSiteLabel(site) {
  switch (site) {
    case 'goodreads': return 'Goodreads';
    case 'amazon': return 'Amazon';
    case 'librarything': return 'LibraryThing';
    default: return 'Página Externa';
  }
}

export function isSupportedBookPageUrl(input = '') {
  const trimmed = String(input || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  return detectSiteFromUrl(trimmed) !== 'unknown';
}

/**
 * Extrai identificadores úteis diretamente da URL (sem precisar fazer request).
 */
export function extractHintsFromUrl(rawUrl = '') {
  const url = String(rawUrl || '').trim();
  const site = detectSiteFromUrl(url);
  const hints = { site, url, isbn: '', asin: '', titleSlug: '' };

  if (site === 'amazon') {
    const m = url.match(/\/(?:dp|gp\/product|product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?#]|$)/i);
    if (m) {
      const code = m[1].toUpperCase();
      hints.asin = code;
      if (/^[0-9]{9}[0-9X]$/.test(code)) {
        hints.isbn = code;
      }
    }
    const slugMatch = url.match(/amazon\.[^/]+\/([^/]+)\/(?:dp|gp\/product)\//i);
    if (slugMatch && !/^(dp|gp|product)$/i.test(slugMatch[1])) {
      try {
        hints.titleSlug = decodeURIComponent(slugMatch[1]).replace(/[-_]+/g, ' ').trim();
      } catch (e) {
        hints.titleSlug = slugMatch[1].replace(/[-_]+/g, ' ').trim();
      }
    }
  } else if (site === 'goodreads') {
    const m = url.match(/\/book\/show\/(\d+)(?:[.-]([^/?#]+))?/i);
    if (m && m[2]) {
      try {
        hints.titleSlug = decodeURIComponent(m[2]).replace(/[-_]+/g, ' ').trim();
      } catch (e) {
        hints.titleSlug = m[2].replace(/[-_]+/g, ' ').trim();
      }
    }
  } else if (site === 'librarything') {
    const m = url.match(/\/work\/(\d+)/i);
    if (m) hints.asin = `LT-${m[1]}`;
  }

  return hints;
}

function cleanText(str) {
  return String(str || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanIsbnValue(val) {
  const cleaned = String(val || '').replace(/[^0-9Xx]/g, '').toUpperCase();
  if (cleaned.length === 13 || cleaned.length === 10) return cleaned;
  return '';
}

function pickBestIsbn(candidates = []) {
  const valid = candidates.map(cleanIsbnValue).filter(Boolean);
  return valid.find(i => i.length === 13) || valid[0] || '';
}

function parsePositiveInt(val) {
  const m = String(val || '').replace(/\./g, '').match(/(\d{1,5})/);
  const n = m ? parseInt(m[1], 10) : 0;
  return n > 0 && n < 20000 ? n : 0;
}

function parseSeriesString(raw) {
  const s = cleanText(raw);
  if (!s) return { series: '', volume: '' };
  // Ex: "O Senhor dos Anéis #1" ou "Duna, #2" ou "Harry Potter (Book 3)" ou "Book 1 of 3: ..."
  const hashMatch = s.match(/^(.+?)\s*[,;(]?\s*#\s*([\d.]+(?:\s*-\s*[\d.]+)?)\)?$/i);
  if (hashMatch) {
    return {
      series: cleanText(hashMatch[1].replace(/[(),;]+$/, '')),
      volume: cleanText(hashMatch[2])
    };
  }
  const bookOfMatch = s.match(/^(?:Book|Livro|Vol\.?|Volume)\s*([\d.]+)\s+(?:of|de)\s+\d+\s*[:–—-]\s*(.+)$/i);
  if (bookOfMatch) {
    return {
      series: cleanText(bookOfMatch[2]),
      volume: cleanText(bookOfMatch[1])
    };
  }
  const trailBookMatch = s.match(/^(.+?)\s*\((?:Book|Livro|Vol\.?)\s*([\d.]+)\)$/i);
  if (trailBookMatch) {
    return {
      series: cleanText(trailBookMatch[1]),
      volume: cleanText(trailBookMatch[2])
    };
  }
  return { series: s, volume: '' };
}

function stripHtmlTags(html) {
  return cleanText(String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '));
}

function normalizeEditionResult(raw) {
  const site = raw.site || detectSiteFromUrl(raw.sourceUrl || '');
  const formatRaw = String(raw.format || '').toLowerCase();
  let format = 'fisico';
  if (/kindle|ebook|e-book|epub|digital|mobi/i.test(formatRaw)) format = 'ebook';
  else if (/audio|audiolivro|audiobook|audible/i.test(formatRaw)) format = 'audiobook';

  return {
    source: getSiteLabel(site),
    site,
    sourceUrl: raw.sourceUrl || '',
    title: cleanText(raw.title),
    author: cleanText(raw.author),
    pages: Number(raw.pages) || 0,
    isbn: cleanIsbnValue(raw.isbn),
    publisher: cleanText(raw.publisher),
    coverUrl: normalizeExternalCoverUrl(raw.coverUrl || ''),
    format,
    notes: String(raw.notes || '').replace(/\r\n/g, '\n').trim(),
    series: cleanText(raw.series || ''),
    volume: cleanText(raw.volume || '')
  };
}

/**
 * Extrai dados de um documento HTML usando JSON-LD (Schema.org/Book).
 */
function extractFromJsonLd(doc) {
  const out = {};
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    let parsed;
    try {
      parsed = JSON.parse(script.textContent || '');
    } catch (e) {
      continue;
    }
    const items = Array.isArray(parsed)
      ? parsed
      : (Array.isArray(parsed?.['@graph']) ? parsed['@graph'] : [parsed]);

    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const types = Array.isArray(item['@type']) ? item['@type'] : [item['@type']];
      if (!types.some(t => /book/i.test(String(t || '')))) continue;

      if (!out.title && item.name) out.title = cleanText(item.name);
      if (!out.author && item.author) {
        const authors = Array.isArray(item.author) ? item.author : [item.author];
        out.author = authors
          .map(a => typeof a === 'string' ? a : (a?.name || ''))
          .map(cleanText)
          .filter(Boolean)
          .join(', ');
      }
      if (!out.isbn && item.isbn) out.isbn = cleanIsbnValue(item.isbn);
      if (!out.pages && item.numberOfPages) out.pages = parsePositiveInt(item.numberOfPages);
      if (!out.format && item.bookFormat) out.format = String(item.bookFormat);
      if (!out.coverUrl && item.image) {
        out.coverUrl = typeof item.image === 'string'
          ? item.image
          : (Array.isArray(item.image) ? item.image[0] : (item.image?.url || ''));
      }
      if (!out.publisher && item.publisher) {
        out.publisher = typeof item.publisher === 'string'
          ? item.publisher
          : (item.publisher?.name || '');
      }
      if (!out.notes && item.description) {
        out.notes = stripHtmlTags(item.description);
      }
    }
  }
  return out;
}

function getMeta(doc, selectors) {
  for (const sel of selectors) {
    const el = doc.querySelector(sel);
    const val = el?.getAttribute('content') || '';
    if (cleanText(val)) return cleanText(val);
  }
  return '';
}

function extractFromMetaTags(doc) {
  const out = {};
  out.title = getMeta(doc, [
    'meta[property="og:title"]',
    'meta[name="twitter:title"]'
  ]);
  out.coverUrl = getMeta(doc, [
    'meta[property="og:image"]',
    'meta[name="twitter:image"]'
  ]);
  out.notes = getMeta(doc, [
    'meta[property="og:description"]',
    'meta[name="description"]'
  ]);
  out.isbn = pickBestIsbn([
    getMeta(doc, ['meta[property="books:isbn"]', 'meta[property="book:isbn"]', 'meta[name="isbn"]'])
  ]);
  out.pages = parsePositiveInt(getMeta(doc, ['meta[property="books:page_count"]']));
  out.author = getMeta(doc, ['meta[property="books:author"]', 'meta[name="author"]']);
  return out;
}

function extractGoodreadsSpecific(doc) {
  const out = {};

  const titleEl = doc.querySelector('[data-testid="bookTitle"], h1.Text__title1, #bookTitle');
  if (titleEl) out.title = cleanText(titleEl.textContent);

  const authorEls = Array.from(doc.querySelectorAll('.ContributorLinksList [data-testid="name"], a.authorName span'));
  if (authorEls.length > 0) {
    const unique = [...new Set(authorEls.map(e => cleanText(e.textContent)).filter(Boolean))];
    out.author = unique.join(', ');
  }

  const seriesEl = doc.querySelector('.BookPageTitleSection__title h3.Text__italic a, #bookSeries a');
  if (seriesEl) {
    const parsedSeries = parseSeriesString(seriesEl.textContent);
    out.series = parsedSeries.series;
    out.volume = parsedSeries.volume;
  }

  const pagesEl = doc.querySelector('[data-testid="pagesFormat"], [itemprop="numberOfPages"]');
  if (pagesEl) {
    const txt = cleanText(pagesEl.textContent);
    out.pages = parsePositiveInt(txt);
    if (/kindle|ebook/i.test(txt)) out.format = 'ebook';
    else if (/audio/i.test(txt)) out.format = 'audiobook';
  }

  const descEl = doc.querySelector('[data-testid="description"] .Formatted, #description span:last-child, #description');
  if (descEl) out.notes = cleanText(descEl.textContent);

  const imgEl = doc.querySelector('.BookCover__image img.ResponsiveImage, #coverImage');
  if (imgEl?.getAttribute('src')) out.coverUrl = imgEl.getAttribute('src');

  // Detalhes de edição (ISBN / Editora)
  const detailText = cleanText(doc.querySelector('.EditionDetails, #details')?.textContent || '');
  if (detailText) {
    const isbn13 = detailText.match(/(?:ISBN-?13|ISBN)\s*[:#]?\s*(97[89][0-9\-\s]{10,16})/i);
    const isbn10 = detailText.match(/ISBN(?:-?10)?\s*[:#]?\s*([0-9][0-9\-\s]{8,12}[0-9Xx])/i);
    out.isbn = pickBestIsbn([isbn13?.[1], isbn10?.[1]]);

    const pubMatch = detailText.match(/(?:Published|Publicado).*?\bby\s+([^(\n·]+)|(?:Editora|Publisher)\s*[:#]?\s*([^\n·]+)/i);
    if (pubMatch) out.publisher = cleanText(pubMatch[1] || pubMatch[2]);
  }

  return out;
}

function extractAmazonSpecific(doc) {
  const out = {};

  const titleEl = doc.querySelector('#productTitle, #ebooksProductTitle, #title span');
  if (titleEl) out.title = cleanText(titleEl.textContent);

  const authorEls = Array.from(doc.querySelectorAll('#bylineInfo .author a.a-link-normal, #bylineInfo .contributorNameID'));
  if (authorEls.length > 0) {
    const unique = [...new Set(authorEls.map(e => cleanText(e.textContent)).filter(a => a && !/visite a página|visit amazon/i.test(a)))];
    out.author = unique.join(', ');
  }

  const seriesEl = doc.querySelector('#seriesBulletWidget_feature_div a, #bylineInfo a[href*="series"]');
  if (seriesEl) {
    const parsedSeries = parseSeriesString(seriesEl.textContent);
    out.series = parsedSeries.series;
    out.volume = parsedSeries.volume;
  }

  const coverEl = doc.querySelector('#landingImage, #imgBlkFront, #ebooksImgBlkFront');
  if (coverEl) {
    const dynImg = coverEl.getAttribute('data-a-dynamic-image');
    if (dynImg) {
      try {
        const urls = Object.keys(JSON.parse(dynImg));
        if (urls.length > 0) out.coverUrl = urls[urls.length - 1];
      } catch (e) {}
    }
    if (!out.coverUrl) {
      out.coverUrl = coverEl.getAttribute('data-old-hires') || coverEl.getAttribute('src') || '';
    }
  }

  const descEl = doc.querySelector('#bookDescription_feature_div .a-expander-content, #bookDescription_feature_div noscript');
  if (descEl) out.notes = cleanText(descEl.textContent);

  // Carrossel de atributos (RPI)
  const rpiPages = doc.querySelector('#rpi-attribute-book_details-fiona_pages .rpi-attribute-value');
  if (rpiPages) out.pages = parsePositiveInt(rpiPages.textContent);
  const rpiPublisher = doc.querySelector('#rpi-attribute-book_details-publisher .rpi-attribute-value');
  if (rpiPublisher) out.publisher = cleanText(rpiPublisher.textContent);
  const rpiIsbn13 = doc.querySelector('#rpi-attribute-book_details-isbn13 .rpi-attribute-value');
  const rpiIsbn10 = doc.querySelector('#rpi-attribute-book_details-isbn10 .rpi-attribute-value');
  if (rpiIsbn13 || rpiIsbn10) {
    out.isbn = pickBestIsbn([rpiIsbn13?.textContent, rpiIsbn10?.textContent]);
  }

  // Lista de detalhes (#detailBullets_feature_div e #productDetailsTable)
  const detailsText = cleanText([
    doc.querySelector('#detailBullets_feature_div')?.textContent || '',
    doc.querySelector('#productDetailsTable')?.textContent || '',
    doc.querySelector('#detailBulletsWrapper_feature_div')?.textContent || ''
  ].join('\n'));

  if (detailsText) {
    if (!out.pages) {
      const mPages = detailsText.match(/(?:Número de páginas|Páginas|Print length|Paperback|Hardcover|Capa comum|Capa dura)\s*[:\-]?\s*(\d{1,5})\s*(?:páginas|pages)?/i);
      if (mPages) out.pages = parsePositiveInt(mPages[1]);
    }
    if (!out.isbn) {
      const m13 = detailsText.match(/ISBN-?13\s*[:\-]?\s*(97[89][0-9\-\s]{10,16})/i);
      const m10 = detailsText.match(/ISBN-?10\s*[:\-]?\s*([0-9][0-9\-\s]{8,12}[0-9Xx])/i);
      out.isbn = pickBestIsbn([m13?.[1], m10?.[1]]);
    }
    if (!out.publisher) {
      const mPub = detailsText.match(/(?:Editora|Publisher)\s*[:\-]?\s*([^;(|\n]+)/i);
      if (mPub) out.publisher = cleanText(mPub[1]);
    }
    if (/kindle|ebook/i.test(cleanText(doc.querySelector('#productSubtitle, #bylineInfo')?.textContent || ''))) {
      out.format = 'ebook';
    }
  }

  return out;
}

function extractLibraryThingSpecific(doc) {
  const out = {};

  const titleEl = doc.querySelector('.headsummary h1, h1#title, h1');
  if (titleEl) out.title = cleanText(titleEl.textContent);

  const authorEl = doc.querySelector('.headsummary h2 a, h2.author a, a[href*="/author/"]');
  if (authorEl) out.author = cleanText(authorEl.textContent);

  const coverEl = doc.querySelector('#maincover img, img.workCover, img[src*="pics.librarything.com"]');
  if (coverEl?.getAttribute('src')) out.coverUrl = coverEl.getAttribute('src');

  const seriesEl = doc.querySelector('.series a, a[href*="/series/"], a[href*="/nseries/"]');
  if (seriesEl) {
    const parsedSeries = parseSeriesString(seriesEl.textContent);
    out.series = parsedSeries.series;
    out.volume = parsedSeries.volume;
  }

  const descEl = doc.querySelector('#booksummary .showmore, .qdb_description, .description');
  if (descEl) out.notes = cleanText(descEl.textContent);

  const bodyText = cleanText(doc.body?.textContent || '');
  const m13 = bodyText.match(/ISBN\s*[:#]?\s*(97[89][0-9\-\s]{10,16})/i);
  const m10 = bodyText.match(/ISBN\s*[:#]?\s*([0-9][0-9\-\s]{8,12}[0-9Xx])/i);
  out.isbn = pickBestIsbn([m13?.[1], m10?.[1]]);

  const mPages = bodyText.match(/(\d{2,5})\s*(?:pages|páginas|p\.)/i);
  if (mPages) out.pages = parsePositiveInt(mPages[1]);

  const mPub = bodyText.match(/(?:Publisher|Editora)\s*[:#]?\s*([^\n;|]+)/i);
  if (mPub) out.publisher = cleanText(mPub[1]);

  return out;
}

/**
 * Faz o parse de HTML completo (ou fragmento HTML) vindo de Goodreads, Amazon ou LibraryThing.
 */
export function parseBookHtml(htmlString, sourceUrl = '') {
  const html = String(htmlString || '').trim();
  if (!html) return null;

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const site = detectSiteFromUrl(sourceUrl || html.slice(0, 4000));

  const ld = extractFromJsonLd(doc);
  const meta = extractFromMetaTags(doc);
  let specific = {};
  if (site === 'goodreads') specific = extractGoodreadsSpecific(doc);
  else if (site === 'amazon') specific = extractAmazonSpecific(doc);
  else if (site === 'librarything') specific = extractLibraryThingSpecific(doc);

  // Limpa sufixos comuns em og:title ("Livro by Autor | Goodreads", ": Amazon.com.br: Livros")
  let fallbackTitle = meta.title
    .replace(/\s*\|\s*Goodreads\s*$/i, '')
    .replace(/\s*\|\s*LibraryThing\s*$/i, '')
    .replace(/\s*:\s*Amazon\.[a-z.]+.*$/i, '')
    .replace(/\s+by\s+.+$/i, '');

  const merged = {
    site,
    sourceUrl: sourceUrl || doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
    title: specific.title || ld.title || fallbackTitle,
    author: specific.author || ld.author || meta.author,
    pages: specific.pages || ld.pages || meta.pages || 0,
    isbn: pickBestIsbn([specific.isbn, ld.isbn, meta.isbn, extractHintsFromUrl(sourceUrl).isbn]),
    publisher: specific.publisher || ld.publisher || '',
    coverUrl: specific.coverUrl || ld.coverUrl || meta.coverUrl || '',
    format: specific.format || ld.format || '',
    notes: specific.notes || ld.notes || meta.notes || '',
    series: specific.series || '',
    volume: specific.volume || ''
  };

  if (!merged.title && !merged.isbn) return null;
  return normalizeEditionResult(merged);
}

/**
 * Fallback inteligente quando o usuário copia e cola apenas o texto visível da página.
 */
export function parseBookPlainText(rawText, sourceUrl = '') {
  const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) return null;

  const site = detectSiteFromUrl(sourceUrl || text);
  const lines = text.split('\n').map(cleanText).filter(Boolean);

  let isbn = '';
  const m13 = text.match(/(?:ISBN-?13|ISBN)\s*[:#\-]?\s*(97[89][0-9\-\s]{10,16})/i);
  const m10 = text.match(/ISBN(?:-?10)?\s*[:#\-]?\s*([0-9][0-9\-\s]{8,12}[0-9Xx])/i);
  const rawIsbn = text.match(/\b(97[89][0-9]{10})\b/);
  isbn = pickBestIsbn([m13?.[1], m10?.[1], rawIsbn?.[1], extractHintsFromUrl(sourceUrl).isbn]);

  let pages = 0;
  const mPages = text.match(/(?:Número de páginas|Páginas|Print length|Paperback|Hardcover|Capa comum|Capa dura)\s*[:\-]?\s*(\d{1,5})\b/i)
    || text.match(/\b(\d{2,5})\s*(?:pages|páginas)\b/i);
  if (mPages) pages = parsePositiveInt(mPages[1]);

  let publisher = '';
  const mPub = text.match(/(?:Editora|Publisher)\s*[:\-]?\s*([^\n;|(]+)/i);
  if (mPub) publisher = cleanText(mPub[1]);

  let author = '';
  const mAuthor = text.match(/(?:Autor(?:a)?|Author|por|by)\s*[:\-]?\s*([^\n|]+)/i);
  if (mAuthor) author = cleanText(mAuthor[1]);

  let format = 'fisico';
  if (/\b(kindle|ebook|e-book|epub)\b/i.test(text)) format = 'ebook';
  else if (/\b(audiolivro|audiobook|audible)\b/i.test(text)) format = 'audiobook';

  let title = '';
  const mTitle = text.match(/(?:Título|Title)\s*[:\-]?\s*([^\n]+)/i);
  if (mTitle) {
    title = cleanText(mTitle[1]);
  } else if (lines.length > 0) {
    title = lines.find(l => l.length > 2 && !/^(amazon|goodreads|librarything|isbn|editora|autor|http)/i.test(l)) || lines[0];
  }

  let series = '';
  let volume = '';
  const mSeries = text.match(/(?:Série|Series|Coleção)\s*[:\-]?\s*([^\n]+)/i);
  if (mSeries) {
    const parsedSeries = parseSeriesString(mSeries[1]);
    series = parsedSeries.series;
    volume = parsedSeries.volume;
  }

  if (!title && !isbn) return null;
  return normalizeEditionResult({
    site,
    sourceUrl,
    title,
    author,
    pages,
    isbn,
    publisher,
    format,
    series,
    volume,
    notes: ''
  });
}

/**
 * Faz o parse de um texto colado pelo usuário: detecta automaticamente se é JSON (bookmarklet),
 * HTML completo ou texto simples.
 */
export function parsePastedBookPageContent(rawInput, sourceUrl = '') {
  const input = String(rawInput || '').trim();
  if (!input) return null;

  // 1. JSON gerado pelo bookmarklet
  if (input.startsWith('{') && input.endsWith('}')) {
    try {
      const obj = JSON.parse(input);
      if (obj && (obj.title || obj.isbn)) {
        return normalizeEditionResult({
          ...obj,
          sourceUrl: obj.sourceUrl || sourceUrl
        });
      }
    } catch (e) {
      // continua para HTML/texto
    }
  }

  // 2. HTML completo ou fragmento
  if (/<(?:html|head|meta|script|div|h1|body)\b/i.test(input)) {
    const parsedHtml = parseBookHtml(input, sourceUrl);
    if (parsedHtml) return parsedHtml;
  }

  // 3. Texto simples copiado da página
  return parseBookPlainText(input, sourceUrl);
}

/**
 * Tenta buscar o HTML público de uma URL via proxies CORS gratuitos (sem backend).
 * Pode falhar em sites com bloqueio anti-bot (ex.: Amazon), retornando null para fallback manual.
 */
export async function fetchPageHtmlViaCorsProxy(url, timeoutMs = 9000) {
  const target = String(url || '').trim();
  if (!/^https?:\/\//i.test(target)) return null;

  const proxies = [
    `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`,
    `https://corsproxy.io/?url=${encodeURIComponent(target)}`
  ];

  for (const proxyUrl of proxies) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(proxyUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const html = await res.text();
      if (html && html.length > 500 && !/robot check|captcha|verify you are human/i.test(html.slice(0, 8000))) {
        return html;
      }
    } catch (e) {
      clearTimeout(timer);
    }
  }
  return null;
}

/**
 * Gera o código de um bookmarklet compacto para o usuário favoritar no navegador do computador.
 * Ao clicar nele em uma página do Goodreads, Amazon ou LibraryThing, ele extrai e copia um JSON
 * pronto para colar no Meu Acervo.
 */
export function getBookExtractorBookmarkletCode() {
  const script = `(()=>{const g=s=>document.querySelector(s),m=n=>g('meta[property="'+n+'"],meta[name="'+n+'"]')?.content||'',u=location.href,t=g('[data-testid="bookTitle"],#productTitle,#ebooksProductTitle,h1')?.innerText?.trim()||m('og:title'),a=[...document.querySelectorAll('.ContributorLinksList [data-testid="name"],#bylineInfo .author a,.headsummary h2 a')].map(e=>e.innerText.trim()).filter(Boolean).filter((v,i,x)=>x.indexOf(v)===i).join(', ')||m('books:author'),b=document.body.innerText,i=(b.match(/ISBN-?13[:\\s#]*(97[89][0-9\\-\\s]{10,16})/i)||b.match(/ISBN[:\\s#]*(97[89][0-9\\-\\s]{10,16})/i)||b.match(/ISBN(?:-?10)?[:\\s#]*([0-9][0-9\\-\\s]{8,12}[0-9Xx])/i)||[])[1]||m('books:isbn'),p=(g('[data-testid="pagesFormat"],#rpi-attribute-book_details-fiona_pages .rpi-attribute-value')?.innerText||b.match(/(?:Número de páginas|Páginas|Print length|Paperback|Hardcover)[:\\s]*(\\d{1,5})/i)?.[1]||b.match(/(\\d{2,5})\\s*(?:pages|páginas)/i)?.[1]||'').replace(/\\D/g,''),pub=g('#rpi-attribute-book_details-publisher .rpi-attribute-value')?.innerText?.trim()||(b.match(/(?:Editora|Publisher)[:\\s]*([^\\n;|(]+)/i)||[])[1]?.trim()||'',cov=g('.BookCover__image img.ResponsiveImage,#landingImage,#imgBlkFront,#maincover img')?.src||m('og:image'),n=g('[data-testid="description"] .Formatted,#bookDescription_feature_div .a-expander-content,#booksummary .showmore')?.innerText?.trim()||m('og:description'),d=JSON.stringify({sourceUrl:u,title:t,author:a,isbn:i,pages:Number(p)||0,publisher:pub,coverUrl:cov,notes:n});navigator.clipboard.writeText(d).then(()=>alert('Dados copiados! Agora cole no Meu Acervo.')).catch(()=>prompt('Copie os dados abaixo:',d));})()`;
  return `javascript:${script}`;
}
