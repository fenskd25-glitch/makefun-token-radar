(() => {
  'use strict';
  const data = window.RADAR_DATA;
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const full = n => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
  const short = n => '$' + (n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n.toLocaleString('en-US', { maximumFractionDigits: 0 }));
  const money = n => `<span title="${full(n)}">${short(n)}</span>`;
  const change = n => n === null ? '<span class="muted">Not reported</span>' : `<span class="${n >= 0 ? 'positive' : 'negative'}">${n > 0 ? '+' : ''}${n.toFixed(2)}%</span>`;
  const multiple = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '×';
  let sortKey = 'rank';
  let direction = 1;
  let page = 1;
  const pageSize = 25;
  const rankedCategories = new Set(data.rows.map(r => r.category));
  const categoryModels = data.category_models.filter(m => rankedCategories.has(m.category));

  $('snapshot-date').textContent = data.as_of;
  $('watchlist-total').textContent = data.watchlist_count;
  $('metrics').innerHTML = [
    ['Launch candidates', data.rows.length.toLocaleString('en-US'), 'From ' + data.universe_count + ' protocols in the sealed universe'],
    ['Implied value universe', money(data.rows.reduce((sum, r) => sum + r.implied_value_usd, 0)), 'A comparative estimate across all candidates'],
    ['Watchlist covered', data.rows.filter(r => r.in_watchlist).length + ' / ' + data.watchlist_count, 'Ranked on the same terms as every candidate'],
    ['Global median multiple', multiple(data.global_multiple), data.global_comparable_count + ' recorded-token comparables'],
    ['Snapshot protocols', data.universe_count.toLocaleString('en-US'), 'The complete sealed universe'],
    ['Categories covered', rankedCategories.size, 'Across all ranked candidates'],
    ['Comparable samples', data.global_comparable_count, 'Recorded market caps / TVL'],
    ['Ranked TVL', money(data.rows.reduce((sum, r) => sum + r.tvl_usd, 0)), 'Total locked across candidates'],
  ].map(([label, value, note]) => `<div class="metric"><div class="metric-label">${label}</div><div class="metric-value">${value}</div><small>${note}</small></div>`).join('');

  const ratio = n => n !== 0 && Math.abs(n) < 0.01 ? n.toExponential(0) : n.toFixed(2);
  $('model-count').textContent = categoryModels.length + ' categories';
  $('category-models').innerHTML = categoryModels.map(m => `<div class="model-item${m.multiple_source === 'Global median' ? ' fallback' : ''}" title="${escape(m.category)}: ${m.comparable_count} category peers; ${m.valuation_sample_count} valuation samples">
    <span class="model-name">${escape(m.category)}</span><span class="model-count">${m.comparable_count}</span><b class="model-median">${multiple(m.multiple)}${m.multiple_source === 'Global median' ? '*' : ''}</b><span class="model-range">${ratio(m.peer_ratio_min)}–${ratio(m.peer_ratio_max)}</span>
  </div>`).join('');

  function fillOptions(id, values) {
    $(id).insertAdjacentHTML('beforeend', values.map(v => `<option value="${escape(v)}">${escape(v)}</option>`).join(''));
  }
  fillOptions('category', [...new Set(data.rows.map(r => r.category))].sort());
  fillOptions('chain', [...new Set(data.rows.flatMap(r => r.chains))].sort());

  function renderBoard() {
    const query = $('search').value.trim().toLowerCase();
    const rows = data.rows.filter(r => r.name.toLowerCase().includes(query) &&
      (!$('category').value || r.category === $('category').value) &&
      (!$('chain').value || r.chains.includes($('chain').value)) &&
      (!$('watchlist').checked || r.in_watchlist));
    rows.sort((a, b) => {
      let x = a[sortKey], y = b[sortKey];
      if (sortKey === 'chains') { x = a.chains[0] ?? ''; y = b.chains[0] ?? ''; }
      if (x === null) return y === null ? a.rank - b.rank : 1;
      if (y === null) return -1;
      return (typeof x === 'string' ? x.localeCompare(y, 'en') : x - y) * direction || a.rank - b.rank;
    });
    $('result-count').textContent = rows.length.toLocaleString('en-US');
    $('empty').hidden = rows.length !== 0;
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    page = Math.min(page, pages);
    const start = (page - 1) * pageSize;
    const filters = [query ? `Name: ${$('search').value.trim()}` : '', $('category').value, $('chain').value, $('watchlist').checked ? 'Watchlist only' : ''].filter(Boolean);
    $('filter-summary').textContent = filters.length ? 'Filtered by ' + filters.join(' / ') : `All candidates · TVL ≥ ${short(data.tvl_floor_usd)} · Hover values for full amounts`;
    $('page-status').textContent = rows.length ? `Showing ${start + 1}–${Math.min(start + pageSize, rows.length)} of ${rows.length.toLocaleString('en-US')} candidates` : '0 candidates';
    $('page-number').textContent = `${page} / ${pages}`;
    $('prev-page').disabled = page === 1;
    $('next-page').disabled = page === pages;
    $('rows').innerHTML = rows.slice(start, start + pageSize).map(r => `<tr data-slug="${escape(r.slug)}">
      <td class="rank">${String(r.rank).padStart(2, '0')}</td>
      <td><button class="protocol-button" data-slug="${escape(r.slug)}" title="No token recorded · Open protocol details">${escape(r.name)}${r.in_watchlist ? '<i class="watch-dot" title="Watchlist"></i>' : ''}</button></td>
      <td><span class="category-chip">${escape(r.category)}</span></td>
      <td class="chain-cell" title="${escape(r.chains.join(', '))}">${r.chains.length > 1 ? `<span class="chain-count">${r.chains.length} chains</span> · ` : ''}${escape(r.chains[0] ?? 'Not reported')}</td>
      <td class="numeric">${money(r.tvl_usd)}</td><td class="numeric">${change(r.change_7d)}</td>
      <td class="numeric value-cell">${money(r.implied_value_usd)}</td><td class="numeric" title="${escape(r.multiple_source)} · ${r.valuation_sample_count} samples">${multiple(r.multiple)}</td>
      <td class="numeric peer-count" title="${r.comparable_count} category peers; ${r.valuation_sample_count} samples used">${r.comparable_count}${r.multiple_source === 'Global median' ? '<span class="fallback-marker">*</span>' : ''}</td>
    </tr>`).join('');
    document.querySelectorAll('th[data-key]').forEach(th => {
      th.removeAttribute('aria-sort');
      th.querySelector('.sort-icon').textContent = th.dataset.key === sortKey ? (direction === 1 ? '↑' : '↓') : '↕';
      if (th.dataset.key === sortKey) th.setAttribute('aria-sort', direction === 1 ? 'ascending' : 'descending');
    });
  }

  function renderDetail(row) {
    const categoryNote = row.multiple_source === 'Global median' ? `${row.comparable_count} category samples; global fallback uses ${row.valuation_sample_count} peers.` : `${row.comparable_count} recorded-token peers in ${escape(row.category)}.`;
    const model = data.category_models.find(m => m.category === row.category);
    const peers = data.valuation_peers.filter(p => row.multiple_source === 'Global median' || p.category === row.category)
      .sort((a, b) => Math.abs(a.ratio - row.multiple) - Math.abs(b.ratio - row.multiple) || a.slug.localeCompare(b.slug)).slice(0, 5);
    $('detail-view').innerHTML = `<button class="back" id="back" type="button">← Back to ranking</button>
      <div class="detail-heading"><div><p class="eyebrow">PROTOCOL FILE / RANK ${row.rank}${row.in_watchlist ? ' / WATCHLIST' : ''}</p><h1>${escape(row.name)}</h1><p class="detail-chains">${escape(row.category)} · ${escape(row.chains.join(' · ') || 'Chain not reported')}</p></div><span class="record-label">No token recorded</span></div>
      <div class="detail-grid"><article class="detail-card"><p class="eyebrow">THE SNAPSHOT</p><h2>What the numbers imply</h2>
      <div class="facts">
        <div><div class="fact-label">Total value locked</div><div class="fact-value">${money(row.tvl_usd)}<small>${full(row.tvl_usd)}</small></div></div>
        <div><div class="fact-label">TVL change / 7 days</div><div class="fact-value">${change(row.change_7d)}</div></div>
        <div><div class="fact-label">Implied token value</div><div class="fact-value value-cell">${money(row.implied_value_usd)}<small>${full(row.implied_value_usd)}</small></div></div>
        <div><div class="fact-label">${escape(row.multiple_source)}</div><div class="fact-value">${multiple(row.multiple)}<small>${categoryNote}</small></div></div>
        <div><div class="fact-label">Listed in DefiLlama</div><div class="fact-value">${escape(row.listed_at ?? 'Not reported')}<small>${row.tracking_days === null ? 'Tracking age unavailable' : row.tracking_days.toLocaleString('en-US') + ' days tracked as of ' + data.as_of}</small></div></div>
        <div><div class="fact-label">Category comparables</div><div class="fact-value">${row.comparable_count}<small>Snapshot protocols with recorded market caps</small></div></div>
      </div><div class="formula">${full(row.tvl_usd)} × ${multiple(row.multiple)}<br>≈ ${full(row.implied_value_usd)} implied value</div>
      <p class="detail-note">TVL is multiplied by the full-precision median. Displayed multiples are rounded. Growth and listing dates supply context only.</p>
      <div class="peer-section"><h3>Inside the multiple</h3><p class="detail-note">Observed peer range: ${multiple(model.peer_ratio_min)}–${multiple(model.peer_ratio_max)}. This range describes the samples, not a forecast interval.</p><div class="peer-heading"><span>Peers nearest the median</span><span>MCAP / TVL</span></div>${peers.map(p => `<div class="peer-row"><span>${escape(p.name)}<small>${escape(p.category)} · MCap ${full(p.mcap_usd)} / TVL ${full(p.tvl_usd)}</small></span><b>${multiple(p.ratio)}</b></div>`).join('')}</div></article>
      <article class="detail-card"><p class="eyebrow">THE PARTICIPATION PLAN</p><h2>Four weeks of deliberate activity</h2><ol class="plan">${row.farm_plan.map(step => `<li>${escape(step)}</li>`).join('')}</ol><p class="detail-note">Asset amounts are illustrative allocations, not fees. Gas, interest and trading costs vary; read the app's quoted costs. No reward or token launch is assumed.</p></article></div>`;
    $('back').addEventListener('click', () => { location.hash = 'board'; });
  }

  function route() {
    const slug = location.hash.startsWith('#protocol/') ? decodeURIComponent(location.hash.slice(10)) : null;
    const row = data.rows.find(r => r.slug === slug);
    $('board-view').hidden = Boolean(row);
    $('detail-view').hidden = !row;
    if (row) renderDetail(row);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  $('filters').addEventListener('submit', e => e.preventDefault());
  ['search', 'category', 'chain', 'watchlist'].forEach(id => $(id).addEventListener(id === 'search' ? 'input' : 'change', () => { page = 1; renderBoard(); }));
  $('reset').addEventListener('click', () => { $('filters').reset(); page = 1; renderBoard(); });
  $('prev-page').addEventListener('click', () => { page--; renderBoard(); });
  $('next-page').addEventListener('click', () => { page++; renderBoard(); });
  document.querySelectorAll('th[data-key]').forEach(th => th.querySelector('button').addEventListener('click', () => {
    if (sortKey === th.dataset.key) direction *= -1;
    else { sortKey = th.dataset.key; direction = ['rank', 'name', 'category', 'chains'].includes(sortKey) ? 1 : -1; }
    page = 1;
    renderBoard();
  }));
  $('rows').addEventListener('click', e => { const tr = e.target.closest('tr[data-slug]'); if (tr) location.hash = 'protocol/' + encodeURIComponent(tr.dataset.slug); });
  window.addEventListener('hashchange', route);
  renderBoard();
  route();
})();
