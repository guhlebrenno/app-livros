/**
 * Estatísticas de leitura (livros e páginas concluídos por ano, trimestre e mês).
 */
import { state } from '../core/state.js';
import { escapeHtml } from '../core/utils.js';

export function setStatsMetric(metric) {
  state.statsMetric = metric;
  document.getElementById('btnMetricBooks').className = metric === 'books'
    ? 'flex-1 py-1.5 rounded-lg text-xs font-bold bg-gr-brown text-white transition'
    : 'flex-1 py-1.5 rounded-lg text-xs font-semibold text-gr-brown transition';
  document.getElementById('btnMetricPages').className = metric === 'pages'
    ? 'flex-1 py-1.5 rounded-lg text-xs font-bold bg-gr-brown text-white transition'
    : 'flex-1 py-1.5 rounded-lg text-xs font-semibold text-gr-brown transition';
  renderStats();
}

export function setStatsPeriod(period) {
  state.statsPeriod = period;
  ['year', 'quarter', 'month'].forEach(p => {
    const btn = document.getElementById(`btnPeriod${p.charAt(0).toUpperCase() + p.slice(1)}`);
    if (btn) {
      btn.className = p === period
        ? 'flex-1 py-1.5 rounded-lg text-[11px] font-bold bg-gr-teal text-white transition'
        : 'flex-1 py-1.5 rounded-lg text-[11px] font-semibold text-gr-brown transition';
    }
  });
  renderStats();
}

export function renderStats() {
  const yearSel = document.getElementById('statsYearSelect');
  const summaryBox = document.getElementById('statsTotalSummary');
  const chartBox = document.getElementById('statsChartContainer');
  if (!yearSel || !summaryBox || !chartBox) return;

  const curYear = new Date().getFullYear();
  const events = [];
  const yearsSet = new Set([curYear]);

  for (const b of state.books) {
    const basePages = Number(b.pages) || 0;
    const hist = Array.isArray(b.readingHistory) ? b.readingHistory : [];
    if (hist.length > 0) {
      for (const h of hist) {
        if (h.endDate) {
          const y = Number(String(h.endDate).slice(0, 4));
          if (y > 1900) yearsSet.add(y);
          events.push({
            date: h.endDate,
            pages: Number(h.pages) || basePages,
            rating: Number(h.rating) || Number(b.rating) || 0
          });
        }
      }
    } else if (b.status === 'read' && b.readDate) {
      const y = Number(String(b.readDate).slice(0, 4));
      if (y > 1900) yearsSet.add(y);
      events.push({ date: b.readDate, pages: basePages, rating: Number(b.rating) || 0 });
    }
  }

  const prevSelected = Number(yearSel.value) || curYear;
  const sortedYears = Array.from(yearsSet).sort((a, b) => b - a);
  yearSel.innerHTML = sortedYears.map(y => `<option value="${y}" ${y === prevSelected ? 'selected' : ''}>${y}</option>`).join('');
  const selectedYear = Number(yearSel.value) || curYear;

  const yearEvents = events.filter(e => Number(String(e.date).slice(0, 4)) === selectedYear);
  const totalBooks = yearEvents.length;
  const totalPages = yearEvents.reduce((acc, e) => acc + e.pages, 0);
  const ratedEvents = yearEvents.filter(e => e.rating > 0);
  const avgRating = ratedEvents.length > 0 ? (ratedEvents.reduce((a, e) => a + e.rating, 0) / ratedEvents.length).toFixed(1) : '—';

  summaryBox.innerHTML = `
    <div class="bg-gr-bg p-2.5 rounded-2xl border border-gr-border text-center">
      <div class="text-lg font-bold text-gr-brown">${totalBooks}</div>
      <div class="text-[10px] text-gr-muted">Livros Lidos</div>
    </div>
    <div class="bg-gr-bg p-2.5 rounded-2xl border border-gr-border text-center">
      <div class="text-lg font-bold text-gr-teal">${totalPages.toLocaleString('pt-BR')}</div>
      <div class="text-[10px] text-gr-muted">Páginas</div>
    </div>
    <div class="bg-gr-bg p-2.5 rounded-2xl border border-gr-border text-center">
      <div class="text-lg font-bold text-amber-600">${avgRating}</div>
      <div class="text-[10px] text-gr-muted">Nota Média</div>
    </div>
  `;

  let buckets = [];
  if (state.statsPeriod === 'year') {
    buckets = sortedYears.slice(0, 6).reverse().map(y => {
      const evs = events.filter(e => Number(String(e.date).slice(0, 4)) === y);
      return { label: String(y), val: state.statsMetric === 'books' ? evs.length : evs.reduce((a, e) => a + e.pages, 0) };
    });
  } else if (state.statsPeriod === 'quarter') {
    buckets = [1, 2, 3, 4].map(q => {
      const evs = yearEvents.filter(e => Math.ceil((Number(String(e.date).slice(5, 7)) || 1) / 3) === q);
      return { label: `${q}º Trim`, val: state.statsMetric === 'books' ? evs.length : evs.reduce((a, e) => a + e.pages, 0) };
    });
  } else {
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    buckets = months.map((mName, idx) => {
      const evs = yearEvents.filter(e => (Number(String(e.date).slice(5, 7)) || 0) === idx + 1);
      return { label: mName, val: state.statsMetric === 'books' ? evs.length : evs.reduce((a, e) => a + e.pages, 0) };
    });
  }

  const maxVal = Math.max(1, ...buckets.map(b => b.val));
  chartBox.innerHTML = `
    <h3 class="font-serif font-bold text-sm text-gr-brown">${state.statsMetric === 'books' ? 'Livros concluídos' : 'Páginas lidas'}</h3>
    <div class="space-y-2">
      ${buckets.map(b => {
        const pct = Math.round((b.val / maxVal) * 100);
        return `
          <div class="flex items-center gap-2 text-xs">
            <span class="w-12 font-semibold text-gr-muted shrink-0">${escapeHtml(b.label)}</span>
            <div class="flex-1 h-4 rounded-full bg-gr-bg overflow-hidden border border-gr-border">
              <div class="h-full bg-gr-teal rounded-full" style="width: ${pct}%"></div>
            </div>
            <span class="w-12 text-right font-bold text-gr-brown shrink-0">${b.val.toLocaleString('pt-BR')}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}
