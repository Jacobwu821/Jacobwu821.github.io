/**
 * Resonance Research Sub-Workbench Engine
 * Orchestrates the 5 ordered research pillars:
 * 01 Literature -> 02 Knowledge Graph -> 03 Academic Homepage -> 04 Multi-Repo Lab Studio -> 05 Extra Research Sites
 */
(function () {
  const THEME_KEY = 'cqed_suite_theme';
  const RES_STATE_KEY = 'resonance_research_hub_v2';
  const LIT_STATE_KEY = 'cqed_pulse_user_state_v1';
  const SCRATCH_KEY = 'cqed_workbench_scratchpad_v1';

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function applyTheme(t) {
    const valid = ['observatory', 'ivory', 'celadon'].includes(t) ? t : 'observatory';
    document.documentElement.setAttribute('data-theme', valid);
    try { localStorage.setItem(THEME_KEY, valid); } catch (e) {}
    document.querySelectorAll('.theme-btn').forEach((b) => b.classList.toggle('active', b.dataset.themeVal === valid));
  }

  function loadResState() {
    const def = window.RESONANCE_RESEARCH_CONFIG || {};
    try {
      const raw = localStorage.getItem(RES_STATE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          coreModules: Object.assign({}, def.coreModules, p.coreModules || {}),
          extraSites: Array.isArray(p.extraSites) ? p.extraSites : JSON.parse(JSON.stringify(def.extraResearchSites || []))
        };
      }
    } catch (e) {}
    return {
      coreModules: Object.assign({}, def.coreModules),
      extraSites: JSON.parse(JSON.stringify(def.extraResearchSites || []))
    };
  }

  let state = loadResState();
  function saveState() {
    try { localStorage.setItem(RES_STATE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function renderSyncedLiteratureQueue() {
    const base = window.CAVITY_QED_DEFAULT_PAPERS || [];
    let lit = null;
    try {
      const raw = localStorage.getItem(LIT_STATE_KEY);
      if (raw) lit = JSON.parse(raw);
    } catch (e) {}

    const statusMap = lit?.status || {};
    const seen = new Set();
    const all = [];
    (lit?.customPapers || []).concat(base).forEach((p) => {
      if (!seen.has(p.id)) { seen.add(p.id); all.push(p); }
    });

    const queue = all.filter((p) => ['reading', 'todo'].includes(statusMap[p.id])).slice(0, 3);
    const litUrl = state.coreModules.literatureUrl || './literature/index.html';

    document.getElementById('lit-count-badge').textContent = `馆藏 ${all.length} 篇`;
    document.getElementById('lit-queue-box').innerHTML = queue.length
      ? queue.map((p) => `
          <a class="queue-link" href="${escapeHtml(litUrl)}#paper=${encodeURIComponent(p.id)}">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500">${escapeHtml(p.zhTitle)}</span>
            <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--accent-amber);flex-shrink:0">${statusMap[p.id] === 'reading' ? '🔬 精读中' : '📌 待读'}</span>
          </a>
        `).join('')
      : '<span style="color:var(--text-muted);font-size:12px">还没有标记待读的文献。进入论文板块，在卡片上点「标记状态」即可。</span>';

    // Update dynamic URLs on core module links
    document.querySelectorAll('[data-core-link]').forEach((a) => {
      const key = a.dataset.coreLink;
      if (state.coreModules[key]) a.href = state.coreModules[key];
    });
  }

  function renderExtraSites() {
    const grid = document.getElementById('extra-sites-grid');
    grid.innerHTML = state.extraSites.map((s) => {
      const isExt = /^https?:/.test(s.url);
      return `
        <article class="extra-card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--accent-cyan);background:var(--bg-subtle);padding:2px 8px;border-radius:999px">${escapeHtml(s.badge || '扩展科研站')}</span>
            <button class="btn" style="padding:2px 7px;font-size:11px" data-edit-ext="${escapeHtml(s.id)}">✎ 编辑</button>
          </div>
          <div>
            <h3 style="font-family:var(--font-serif);font-size:17.5px;margin:0 0 2px">${escapeHtml(s.name)}</h3>
            <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted)">${escapeHtml(s.subtitle || s.url)}</div>
          </div>
          <p style="margin:0;font-size:12.8px;color:var(--text-secondary);flex:1">${escapeHtml(s.desc)}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px dashed var(--border-subtle)">
            <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(s.url)}</span>
            <a class="btn" href="${escapeHtml(s.url)}" ${isExt ? 'target="_blank" rel="noopener noreferrer"' : ''}>访问 ↗</a>
          </div>
        </article>
      `;
    }).join('') + `
      <button class="add-slot-btn" id="inline-add-ext-btn" type="button">
        <span style="font-size:24px">＋</span>
        <strong style="font-size:14px">05 · 接入额外科研网页</strong>
        <span style="font-size:11.8px;max-width:210px;text-align:center">随时接入你新做的专题页、课题组内部 Wiki 或云端量子平台</span>
      </button>
    `;

    grid.querySelectorAll('[data-edit-ext]').forEach((b) => {
      b.addEventListener('click', () => openExtModal(b.dataset.editExt));
    });
    document.getElementById('inline-add-ext-btn').addEventListener('click', () => openExtModal(null));
  }

  function renderJournals() {
    const list = window.RESONANCE_RESEARCH_CONFIG?.journalQuickLinks || [];
    document.getElementById('journals-grid').innerHTML = list.map((j) => `
      <a class="journal-tile" href="${escapeHtml(j.url)}" target="_blank" rel="noopener noreferrer">
        <span>${escapeHtml(j.name)}</span>
        <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted)">${escapeHtml(j.tag)} ↗</span>
      </a>
    `).join('');
  }

  function renderScratch(raw) {
    const el = document.getElementById('scratch-preview');
    if (!raw.trim()) {
      el.innerHTML = '<span style="color:var(--text-muted)">支持 <code>$...$</code> 与 <code>$$...$$</code> 实时物理公式预览</span>';
      return;
    }
    let html = escapeHtml(raw);
    html = html.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
      if (window.katex) {
        try { return `<div style="margin:6px 0;overflow-x:auto">${window.katex.renderToString(tex.trim(), { displayMode: true, throwOnError: false })}</div>`; } catch (e) {}
      }
      return `<code>${tex}</code>`;
    });
    html = html.replace(/\$([^$\n]+?)\$/g, (_, tex) => {
      if (window.katex) {
        try { return window.katex.renderToString(tex.trim(), { displayMode: false, throwOnError: false }); } catch (e) {}
      }
      return `<code>${tex}</code>`;
    });
    el.innerHTML = html.replace(/\n/g, '<br>');
  }

  // Modal management
  function openModal(id) {
    document.getElementById('modal-backdrop').classList.add('open');
    document.querySelectorAll('.modal-dialog').forEach((m) => m.classList.remove('open'));
    document.getElementById(id)?.classList.add('open');
  }
  function closeModals() {
    document.getElementById('modal-backdrop').classList.remove('open');
    document.querySelectorAll('.modal-dialog').forEach((m) => m.classList.remove('open'));
  }

  function openExtModal(extId) {
    const delBtn = document.getElementById('ext-del-btn');
    if (extId) {
      const s = state.extraSites.find((x) => x.id === extId);
      if (!s) return;
      document.getElementById('ext-id').value = s.id;
      document.getElementById('ext-name').value = s.name;
      document.getElementById('ext-sub').value = s.subtitle || '';
      document.getElementById('ext-url').value = s.url;
      document.getElementById('ext-badge').value = s.badge || '扩展科研站';
      document.getElementById('ext-desc').value = s.desc || '';
      delBtn.style.display = 'inline-flex';
    } else {
      document.getElementById('ext-form').reset();
      document.getElementById('ext-id').value = '';
      delBtn.style.display = 'none';
    }
    openModal('ext-modal');
  }

  function exportResearchConfig() {
    const payload = {
      coreModules: state.coreModules,
      extraResearchSites: state.extraSites,
      journalQuickLinks: window.RESONANCE_RESEARCH_CONFIG?.journalQuickLinks || []
    };
    const code = `// Auto-exported from Resonance Research Sub-Workbench — Replace research/assets/research-data.js\n(function () {\n  window.RESONANCE_RESEARCH_CONFIG = ${JSON.stringify(payload, null, 2)};\n})();\n`;
    const blob = new Blob([code], { type: 'application/javascript;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'research-data.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('✓ 已导出 research-data.js 配置文件');
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(localStorage.getItem(THEME_KEY) || 'observatory');
    document.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.themeVal)));

    renderSyncedLiteratureQueue();
    renderExtraSites();
    renderJournals();
    window.addEventListener('focus', renderSyncedLiteratureQueue);

    // Academic Search Form
    document.getElementById('res-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('res-search-input').value.trim();
      const eng = document.getElementById('res-search-engine').value;
      if (!q) return;
      if (/^\d{4}\.\d{4,5}(v\d+)?$/.test(q)) {
        window.open(`https://arxiv.org/abs/${q}`, '_blank', 'noopener');
        return;
      }
      if (eng === 'arxiv') window.open(`https://arxiv.org/search/quant-ph?query=${encodeURIComponent(q)}&searchtype=all`, '_blank', 'noopener');
      else if (eng === 'aps') window.open(`https://journals.aps.org/search/results?clauses=%5B%7B%22field%22%3A%22all%22%2C%22value%22%3A%22${encodeURIComponent(q)}%22%2C%22operator%22%3A%22AND%22%7D%5D`, '_blank', 'noopener');
      else window.open(`https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`, '_blank', 'noopener');
    });

    // Edit Core Module URL button (for users deploying sub-modules in separate GitHub repos)
    document.querySelectorAll('[data-edit-core]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.editCore;
        const current = state.coreModules[key] || '';
        const next = window.prompt('自定义该科研模块的跳转地址（支持本地相对路径或独立 GitHub Pages 仓库 URL）：', current);
        if (next && next.trim()) {
          state.coreModules[key] = next.trim();
          saveState();
          renderSyncedLiteratureQueue();
          showToast('✓ 模块跳转链接已更新');
        }
      });
    });

    // Extra sites form
    document.getElementById('top-add-ext-btn').addEventListener('click', () => openExtModal(null));
    document.getElementById('export-res-btn').addEventListener('click', exportResearchConfig);

    document.getElementById('ext-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('ext-id').value;
      const item = {
        id: id || ('ext-' + Date.now()),
        name: document.getElementById('ext-name').value.trim(),
        subtitle: document.getElementById('ext-sub').value.trim(),
        url: document.getElementById('ext-url').value.trim(),
        badge: document.getElementById('ext-badge').value.trim() || '扩展科研站',
        desc: document.getElementById('ext-desc').value.trim()
      };
      if (id) {
        const idx = state.extraSites.findIndex((x) => x.id === id);
        if (idx >= 0) state.extraSites[idx] = item;
      } else {
        state.extraSites.push(item);
      }
      saveState();
      renderExtraSites();
      closeModals();
      showToast('✓ 已保存额外科研网页');
    });

    document.getElementById('ext-del-btn').addEventListener('click', () => {
      const id = document.getElementById('ext-id').value;
      state.extraSites = state.extraSites.filter((x) => x.id !== id);
      saveState();
      renderExtraSites();
      closeModals();
    });

    // Scratchpad
    const sc = document.getElementById('scratch-area');
    const initNote = localStorage.getItem(SCRATCH_KEY) ??
      '推导备忘：Jaynes-Cummings 色散区有效耦合 $\\chi = g^2 / \\Delta$，集体协同参数 $C_N = \\frac{4 N g^2}{\\kappa \\gamma}$。\n$$H_{\\text{JC}} = \\hbar \\omega_c a^\\dagger a + \\frac{1}{2}\\hbar \\omega_a \\sigma_z + \\hbar g (a^\\dagger \\sigma^- + a \\sigma^+)$$';
    sc.value = initNote;
    renderScratch(initNote);
    sc.addEventListener('input', () => {
      try { localStorage.setItem(SCRATCH_KEY, sc.value); } catch (e) {}
      renderScratch(sc.value);
    });

    document.getElementById('modal-backdrop').addEventListener('click', closeModals);
    document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModals));
  });

  window.addEventListener('load', () => {
    const sc = document.getElementById('scratch-area');
    if (sc) renderScratch(sc.value);
  });
})();
