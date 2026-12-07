/**
 * Pulse Daily — AI Frontier & Live Hacker News Reader Engine
 */
(function () {
  const THEME_KEY = 'cqed_suite_theme';
  let activeCat = 'all';

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function applyTheme(t) {
    const valid = ['observatory', 'ivory', 'celadon'].includes(t) ? t : 'observatory';
    document.documentElement.setAttribute('data-theme', valid);
    try { localStorage.setItem(THEME_KEY, valid); } catch (e) {}
    document.querySelectorAll('.theme-btn').forEach((b) => b.classList.toggle('active', b.dataset.themeVal === valid));
  }

  function renderPills() {
    const cats = window.DAILY_PULSE_CATEGORIES || [];
    const items = window.DAILY_PULSE_ITEMS || [];
    const counts = {};
    items.forEach((it) => { counts[it.category] = (counts[it.category] || 0) + 1; });

    const el = document.getElementById('daily-pills');
    let html = `<button class="cat-pill ${activeCat === 'all' ? 'active' : ''}" data-cat="all">全部专题 (${items.length})</button>`;
    cats.forEach((c) => {
      html += `<button class="cat-pill ${activeCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.icon} ${escapeHtml(c.name)} (${counts[c.id] || 0})</button>`;
    });
    el.innerHTML = html;
    el.querySelectorAll('.cat-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.dataset.cat;
        renderPills();
        renderDigest();
      });
    });
  }

  function renderDigest() {
    const items = (window.DAILY_PULSE_ITEMS || []).filter((it) => {
      if (activeCat === 'all') return true;
      if (activeCat === 'ai-group') return it.category !== 'tech-daily';
      return it.category === activeCat;
    });
    const catsMap = {};
    (window.DAILY_PULSE_CATEGORIES || []).forEach((c) => { catsMap[c.id] = c; });

    document.getElementById('digest-list').innerHTML = items.map((it) => {
      const c = catsMap[it.category] || { name: '前沿', icon: '⚡' };
      return `
        <article class="digest-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
            <span class="tag-chip">${c.icon} ${escapeHtml(c.name)} · ${escapeHtml(it.tag)}</span>
            <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted)">${escapeHtml(it.date)} · ${escapeHtml(it.source)}</span>
          </div>
          <h2 style="font-family:var(--font-serif);font-size:19px;margin:0 0 8px;line-height:1.38">
            <a href="${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(it.title)}</a>
          </h2>
          <p style="margin:0;font-size:13.6px;color:var(--text-secondary)">${escapeHtml(it.summary)}</p>
          <div class="insight-callout">
            <strong style="color:var(--accent-amber)">点评（AI 撰写）：</strong>${escapeHtml(it.insight)}
          </div>
          <div style="margin-top:12px;display:flex;justify-content:flex-end">
            <a class="btn" href="${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan)">阅读原始来源 ↗</a>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderOutlets() {
    const outlets = window.DAILY_PULSE_OUTLETS || [];
    document.getElementById('outlets-grid').innerHTML = outlets.map((o) => `
      <a class="outlet-tile" href="${escapeHtml(o.url)}" target="_blank" rel="noopener noreferrer">
        <strong style="display:block;margin-bottom:2px">${escapeHtml(o.name)} ↗</strong>
        <span style="font-size:11px;color:var(--text-muted)">${escapeHtml(o.tag)}</span>
      </a>
    `).join('');
  }

  async function fetchLiveHackerNews() {
    const statusEl = document.getElementById('hn-status');
    const listEl = document.getElementById('hn-live-list');
    statusEl.textContent = '正在获取…';
    try {
      const resp = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const ids = (await resp.json()).slice(0, 10);
      const stories = await Promise.all(
        ids.map((id) => fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then((r) => r.json()))
      );
      statusEl.textContent = `${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} 更新`;
      listEl.innerHTML = stories.filter(Boolean).map((st, idx) => {
        const link = st.url || `https://news.ycombinator.com/item?id=${st.id}`;
        return `
          <a class="hn-item" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">
            <div style="font-size:13px;font-weight:600;line-height:1.4">
              <span style="font-family:var(--font-mono);color:var(--accent-amber);margin-right:5px">${String(idx + 1).padStart(2, '0')}</span>
              ${escapeHtml(st.title)}
            </div>
            <div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);margin-top:3px">
              ▲ ${st.score || 0} pts · 💬 ${st.descendants || 0} comments
            </div>
          </a>
        `;
      }).join('');
    } catch (e) {
      statusEl.textContent = '获取失败（离线或接口不可达），稍后点右上角「刷新」重试。';
    }
  }

  // 过去 48 小时 Hacker News 上热度较高的 AI 相关条目（官方 Algolia 搜索接口）
  async function fetchLiveAI() {
    const statusEl = document.getElementById('ai-live-status');
    const listEl = document.getElementById('ai-live-list');
    statusEl.textContent = '正在获取…';
    try {
      const since = Math.floor(Date.now() / 1000) - 48 * 3600;
      const filt = encodeURIComponent(`created_at_i>${since},points>40`);
      const results = await Promise.all(['AI', 'LLM', 'OpenAI', 'Anthropic'].map((q) =>
        fetch(`https://hn.algolia.com/api/v1/search?tags=story&query=${encodeURIComponent(q)}&numericFilters=${filt}&hitsPerPage=10`)
          .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      ));
      const seen = new Set();
      const hits = [];
      results.forEach((r) => (r.hits || []).forEach((h) => {
        if (h.title && !seen.has(h.objectID)) { seen.add(h.objectID); hits.push(h); }
      }));
      hits.sort((a, b) => (b.points || 0) - (a.points || 0));
      statusEl.textContent = `${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} 更新 · 按热度排序`;
      listEl.innerHTML = hits.slice(0, 8).map((h) => {
        const link = h.url || `https://news.ycombinator.com/item?id=${h.objectID}`;
        return `
          <a class="hn-item" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">
            <div style="font-size:13px;font-weight:600;line-height:1.4">${escapeHtml(h.title)}</div>
            <div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);margin-top:3px">
              ▲ ${h.points || 0} · 💬 ${h.num_comments || 0}
            </div>
          </a>
        `;
      }).join('') || '<div style="font-size:12px;color:var(--text-muted)">过去 48 小时没有高热度的 AI 条目。</div>';
    } catch (e) {
      statusEl.textContent = '获取失败（离线或接口不可达），稍后点右上角「刷新」重试。';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(localStorage.getItem(THEME_KEY) || 'observatory');
    document.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.themeVal)));

    if (window.location.hash.includes('tab=news')) activeCat = 'tech-daily';
    renderPills();
    renderDigest();
    renderOutlets();
    fetchLiveHackerNews();
    fetchLiveAI();

    document.getElementById('refresh-hn-btn').addEventListener('click', () => { fetchLiveHackerNews(); fetchLiveAI(); });
  });
})();
