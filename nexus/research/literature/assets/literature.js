/**
 * CavityQED Pulse — Core Application Engine
 * Syncs seamlessly with Resonance Workbench via shared localStorage keys.
 */
(function () {
  const THEME_KEY = 'cqed_suite_theme';
  const STATE_KEY = 'cqed_pulse_user_state_v1';

  const STATUS_LABELS = {
    none: '标记状态',
    todo: '📌 待精读',
    reading: '🔬 精读中',
    done: '✅ 已归档'
  };

  const STATUS_ORDER = ['none', 'todo', 'reading', 'done'];

  // Load persisted state with thoughtful initial defaults for first-time demo
  function loadUserState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          customPapers: Array.isArray(parsed.customPapers) ? parsed.customPapers : [],
          starred: parsed.starred || {},
          status: parsed.status || {},
          notes: parsed.notes || {}
        };
      }
    } catch (e) {
      console.warn('State load fallback:', e);
    }
    // 首次打开：不预置任何星标、阅读状态或批注，全部由你自己标
    return { customPapers: [], starred: {}, status: {}, notes: {} };
  }

  let userState = loadUserState();

  function saveUserState() {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(userState));
    } catch (e) {
      console.warn('Failed to persist state:', e);
    }
  }

  // Merge custom papers (newest first) + verified curated papers
  function getAllPapers() {
    const base = window.CAVITY_QED_DEFAULT_PAPERS || [];
    const custom = userState.customPapers || [];
    const seen = new Set();
    const merged = [];
    const validCats = new Set((window.CAVITY_QED_CATEGORIES || []).map((c) => c.id));
    custom.concat(base).forEach((p) => {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        // 分类 id 不在当前分类表里的（例如旧版本收入的条目）一律归到「其他 / 新增」，否则不会显示
        merged.push(validCats.has(p.category) ? p : Object.assign({}, p, { category: 'other' }));
      }
    });
    return merged;
  }

  // 本地日期 YYYY-MM-DD，用作新增文献的「加入时间」
  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function addedLabel(p) {
    return p.addedAt ? `加入 ${p.addedAt}` : '加入时间未记录';
  }

  // View State
  let activeCategory = 'all';
  let activeStatusFilter = 'all'; // 'all' | 'starred' | 'todo' | 'reading' | 'done'
  let searchQuery = '';
  let layoutMode = 'grid'; // 'grid' | 'mobile' | 'compact'
  let currentDrawerPaperId = null;

  // Helpers
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderMathString(latex, displayMode) {
    if (!latex) return '';
    if (window.katex && typeof window.katex.renderToString === 'function') {
      try {
        return window.katex.renderToString(latex, {
          displayMode: !!displayMode,
          throwOnError: false,
          strict: false
        });
      } catch (e) {
        return `<code>${escapeHtml(latex)}</code>`;
      }
    }
    return `<code style="font-family:var(--font-mono);color:var(--accent-cyan)">${escapeHtml(latex)}</code>`;
  }

  function buildBibTeX(paper) {
    const firstAuthor = (paper.authors || 'Author').split(',')[0].trim().split(/\s+/).pop().replace(/[^a-zA-Z]/g, '') || 'CavityQED';
    const year = (paper.date || '2025').slice(0, 4);
    const idClean = (paper.arxivId || paper.id || '0000').replace(/[^0-9.]/g, '');
    const citeKey = paper.arxivId ? `${firstAuthor}${year}_${idClean.replace('.', '_')}` : `${firstAuthor}${year}`;
    const authorBib = (paper.authors || '').split(',').map((s) => s.trim()).filter(Boolean)
      .map((n) => (/^et al\.?$/i.test(n) ? 'others' : n)).join(' and ');
    const fields = [
      ['title', paper.enTitle || paper.zhTitle],
      ['author', authorBib]
    ];
    if (paper.journal) {
      fields.push(['journal', paper.journal]);
      if (paper.volume) fields.push(['volume', paper.volume]);
      if (paper.number) fields.push(['number', paper.number]);
      if (paper.pages) fields.push(['pages', paper.pages]);
    }
    fields.push(['year', year]);
    if (paper.doi) fields.push(['doi', paper.doi]);
    if (paper.arxivId) {
      fields.push(['eprint', paper.arxivId]);
      fields.push(['archivePrefix', 'arXiv']);
    }
    if (!paper.doi && paper.url) fields.push(['url', paper.url]);
    const type = paper.journal ? 'article' : 'misc';
    return `@${type}{${citeKey},\n` + fields.map(([k, v]) => `  ${k.padEnd(13)} = {${v}}`).join(',\n') + '\n}';
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        showToast(`✓ 已复制${label}`);
      }).catch(() => fallbackCopy(text, label));
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(`✓ 已复制${label}`);
  }

  // Theme Management
  function applyTheme(theme) {
    const valid = ['observatory', 'ivory', 'celadon'].includes(theme) ? theme : 'observatory';
    document.documentElement.setAttribute('data-theme', valid);
    try {
      localStorage.setItem(THEME_KEY, valid);
    } catch (e) {}
    document.querySelectorAll('.theme-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeVal === valid);
    });
  }

  // Filter logic
  function filterPapers(papers) {
    const q = searchQuery.trim().toLowerCase();
    return papers.filter((p) => {
      if (activeCategory !== 'all' && p.category !== activeCategory) return false;
      const st = userState.status[p.id] || 'none';
      const isStar = !!userState.starred[p.id];
      if (activeStatusFilter === 'starred' && !isStar) return false;
      if (['todo', 'reading', 'done'].includes(activeStatusFilter) && st !== activeStatusFilter) return false;

      if (!q) return true;
      const hay = [
        p.zhTitle,
        p.enTitle,
        p.authors,
        p.affiliation,
        p.summary,
        p.insight,
        p.platform,
        p.source,
        p.arxivId,
        (p.tags || []).join(' '),
        userState.notes[p.id] || ''
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  // Render Masthead Stats & Category Pills
  function renderHeaderAndPills() {
    const allPapers = getAllPapers();
    const categories = window.CAVITY_QED_CATEGORIES || [];

    const starredCount = allPapers.filter((p) => userState.starred[p.id]).length;
    const queueCount = allPapers.filter((p) => ['todo', 'reading'].includes(userState.status[p.id])).length;

    document.getElementById('stat-total').textContent = allPapers.length;
    document.getElementById('stat-cats').textContent = categories.length;
    document.getElementById('stat-starred').textContent = starredCount;
    document.getElementById('stat-queue').textContent = queueCount;

    const pillsContainer = document.getElementById('category-pills');
    const countsByCat = {};
    categories.forEach((c) => { countsByCat[c.id] = 0; });
    allPapers.forEach((p) => {
      countsByCat[p.category] = (countsByCat[p.category] || 0) + 1;
    });

    let html = `
      <button class="cat-pill ${activeCategory === 'all' ? 'active' : ''}" data-cat="all">
        <span>全部方向</span>
        <span class="count">${allPapers.length}</span>
      </button>
    `;

    categories.forEach((c) => {
      html += `
        <button class="cat-pill ${activeCategory === c.id ? 'active' : ''}" data-cat="${c.id}">
          <span>${c.code} ${escapeHtml(c.name)}</span>
          <span class="count">${countsByCat[c.id] || 0}</span>
        </button>
      `;
    });

    pillsContainer.innerHTML = html;
    pillsContainer.querySelectorAll('.cat-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.cat;
        renderAll();
      });
    });

    // Status subfilter chips
    document.querySelectorAll('.status-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.st === activeStatusFilter);
    });
  }

  // Render Paper Cards Grouped by Numbered Section (01..05)
  function renderFeed() {
    const container = document.getElementById('feed-container');
    const allPapers = getAllPapers();
    const filtered = filterPapers(allPapers);
    const categories = window.CAVITY_QED_CATEGORIES || [];

    const shell = document.getElementById('page-shell');
    shell.classList.toggle('mobile-magazine-mode', layoutMode === 'mobile');

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p style="font-size:16px;font-weight:600;color:var(--text-primary);margin:0 0 8px">没有匹配的文献</p>
          <p style="font-size:13px;margin:0 0 16px">清空筛选条件，或点右上角「🌐 最新预印本检索」找新文献。</p>
          <button class="btn btn-primary" id="reset-filters-btn">重置所有筛选</button>
        </div>
      `;
      const resetBtn = document.getElementById('reset-filters-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          activeCategory = 'all';
          activeStatusFilter = 'all';
          searchQuery = '';
          document.getElementById('search-input').value = '';
          renderAll();
        });
      }
      return;
    }

    const sectionsHtml = categories
      .map((cat) => {
        const items = filtered.filter((p) => p.category === cat.id);
        if (items.length === 0) return '';
        const cardsHtml = items.map((p) => renderPaperCard(p)).join('');
        return `
          <section class="category-section" data-section="${cat.id}">
            <div class="section-header">
              <div class="section-title-group">
                <span class="section-code">${cat.code}</span>
                <h2 class="section-name">${escapeHtml(cat.name)}</h2>
                <span class="section-en">${escapeHtml(cat.enName)} · ${items.length} 篇</span>
              </div>
              <span class="section-desc">${escapeHtml(cat.desc)}</span>
            </div>
            <div class="papers-grid ${layoutMode === 'compact' ? 'compact-list' : ''}">
              ${cardsHtml}
            </div>
          </section>
        `;
      })
      .filter(Boolean)
      .join('');

    container.innerHTML = sectionsHtml;

    // Bind card interactions
    container.querySelectorAll('[data-open-drawer]').forEach((el) => {
      el.addEventListener('click', () => openDrawer(el.dataset.openDrawer));
    });

    container.querySelectorAll('[data-toggle-star]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.toggleStar;
        userState.starred[pid] = !userState.starred[pid];
        if (!userState.starred[pid]) delete userState.starred[pid];
        saveUserState();
        renderAll();
      });
    });

    container.querySelectorAll('[data-cycle-status]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.cycleStatus;
        const curr = userState.status[pid] || 'none';
        const next = STATUS_ORDER[(STATUS_ORDER.indexOf(curr) + 1) % STATUS_ORDER.length];
        if (next === 'none') delete userState.status[pid];
        else userState.status[pid] = next;
        saveUserState();
        renderAll();
      });
    });

    container.querySelectorAll('[data-copy-bib]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.copyBib;
        const paper = getAllPapers().find((x) => x.id === pid);
        if (paper) copyText(buildBibTeX(paper), ` BibTeX (${paper.arxivId || paper.id})`);
      });
    });
  }

  function renderPaperCard(p) {
    const isStar = !!userState.starred[p.id];
    const st = userState.status[p.id] || 'none';
    const note = (userState.notes[p.id] || '').trim();
    const svgHtml = window.renderPhysicsSchematic ? window.renderPhysicsSchematic(p.schematic) : '';
    const formulaHtml = p.formula ? renderMathString(p.formula, false) : '';

    return `
      <article class="paper-card" id="card-${escapeHtml(p.id)}">
        <div class="card-meta-top">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <span class="platform-badge">⚛ ${escapeHtml(p.platform || 'Cavity QED')}</span>
            ${p.featured ? '<span class="featured-badge">★ 重点推荐</span>' : ''}
            ${p.isCustom ? '<span class="featured-badge" style="color:var(--accent-emerald)">自己添加</span>' : ''}
          </div>
          <div class="card-quick-toggles">
            <button class="status-pill-btn" data-status="${st}" data-cycle-status="${escapeHtml(p.id)}" title="点击切换阅读进度">
              ${STATUS_LABELS[st]}
            </button>
            <button class="icon-toggle ${isStar ? 'starred' : ''}" data-toggle-star="${escapeHtml(p.id)}" title="星标收藏">
              ${isStar ? '★ 已收藏' : '☆ 收藏'}
            </button>
          </div>
        </div>

        <div class="card-hero-split">
          <div>
            <h3 class="card-zh-title" data-open-drawer="${escapeHtml(p.id)}">${escapeHtml(p.zhTitle)}</h3>
            <p class="card-en-title">${escapeHtml(p.enTitle)}</p>
            <div class="card-authors">
              <span>${escapeHtml(p.authors)}</span>
              ${p.affiliation ? `<span class="affil-tag">· ${escapeHtml(p.affiliation)}</span>` : ''}
            </div>
          </div>
          <div class="schematic-box" data-open-drawer="${escapeHtml(p.id)}" title="点击展开深度研读面板">
            ${svgHtml}
          </div>
        </div>

        <p class="card-summary">${escapeHtml(p.summary)}</p>

        ${p.formula ? `
          <div class="formula-strip">
            <div>${formulaHtml}</div>
            <span class="regime-label">${escapeHtml(p.regime || '')}</span>
          </div>
        ` : ''}

        ${p.insight ? `
        <div class="insight-box">
          <span class="insight-label">备注</span>${escapeHtml(p.insight)}
        </div>
        ` : ''}

        ${note ? `
          <div class="personal-note-preview">
            <strong style="color:var(--accent-emerald)">📝 我的批注：</strong>${escapeHtml(note)}
          </div>
        ` : ''}

        <div class="card-footer">
          <span class="source-meta">${escapeHtml(p.source)}<br><span style="color:var(--accent-emerald)">${escapeHtml(addedLabel(p))}</span></span>
          <div class="card-actions">
            <button class="card-link-btn" data-open-drawer="${escapeHtml(p.id)}">研读 & 笔记</button>
            <button class="card-link-btn" data-copy-bib="${escapeHtml(p.id)}">BibTeX</button>
            ${p.pdfUrl ? `<a class="card-link-btn" href="${escapeHtml(p.pdfUrl)}" target="_blank" rel="noopener noreferrer">PDF ↗</a>` : ''}
            <a class="card-link-btn orig-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">原文 ↗</a>
          </div>
        </div>
      </article>
    `;
  }

  // Deep Reading Inspector Drawer
  function openDrawer(paperId) {
    const paper = getAllPapers().find((p) => p.id === paperId);
    if (!paper) return;
    currentDrawerPaperId = paperId;

    const st = userState.status[paperId] || 'none';
    const isStar = !!userState.starred[paperId];
    const note = userState.notes[paperId] || '';
    const bibtex = buildBibTeX(paper);
    const svgHtml = window.renderPhysicsSchematic ? window.renderPhysicsSchematic(paper.schematic) : '';

    const body = document.getElementById('drawer-body');
    body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span class="platform-badge">⚛ ${escapeHtml(paper.platform || 'Cavity QED')}</span>
        <span class="source-meta">${escapeHtml(paper.source)} · <span style="color:var(--accent-emerald)">${escapeHtml(addedLabel(paper))}</span></span>
      </div>

      <div>
        <h2 style="font-family:var(--font-serif);font-size:22px;margin:0 0 6px;line-height:1.35">${escapeHtml(paper.zhTitle)}</h2>
        <p style="margin:0 0 8px;font-size:13.5px;color:var(--text-muted)">${escapeHtml(paper.enTitle)}</p>
        <p style="margin:0;font-size:12.5px;color:var(--text-secondary)">
          <strong>作者：</strong>${escapeHtml(paper.authors)}
          ${paper.affiliation ? `<br><strong style="color:var(--accent-primary)">团队/机构：</strong>${escapeHtml(paper.affiliation)}` : ''}
        </p>
      </div>

      <div class="drawer-schematic-large">
        ${svgHtml}
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <select id="drawer-status-select" class="btn" style="font-weight:600">
          <option value="none" ${st === 'none' ? 'selected' : ''}>状态：未标记</option>
          <option value="todo" ${st === 'todo' ? 'selected' : ''}>📌 待精读 (同步至工作台)</option>
          <option value="reading" ${st === 'reading' ? 'selected' : ''}>🔬 精读中 (同步至工作台)</option>
          <option value="done" ${st === 'done' ? 'selected' : ''}>✅ 已归档</option>
        </select>
        <button class="btn ${isStar ? 'btn-amber' : ''}" id="drawer-star-btn">
          ${isStar ? '★ 已星标收藏' : '☆ 加入星标收藏'}
        </button>
        <a class="btn btn-primary" href="${escapeHtml(paper.url)}" target="_blank" rel="noopener noreferrer">打开 arXiv 原文 ↗</a>
        ${paper.pdfUrl ? `<a class="btn" href="${escapeHtml(paper.pdfUrl)}" target="_blank" rel="noopener noreferrer">直达 PDF ↗</a>` : ''}
      </div>

      ${paper.formula ? `
        <div>
          <div class="drawer-section-label" style="display:flex;justify-content:space-between;align-items:center">
            <span>核心物理机制 / 有效哈密顿量 (${escapeHtml(paper.regime || '')})</span>
            <button class="card-link-btn" id="drawer-copy-latex">复制 LaTeX</button>
          </div>
          <div class="formula-strip" style="justify-content:center;padding:14px">
            ${renderMathString(paper.formula, true)}
          </div>
        </div>
      ` : ''}

      <div>
        <div class="drawer-section-label">研究内容精要</div>
        <p style="margin:0;font-size:14px;line-height:1.72;color:var(--text-secondary)">${escapeHtml(paper.summary)}</p>
      </div>

      ${paper.insight ? `
      <div class="insight-box">
        <span class="insight-label">备注</span>${escapeHtml(paper.insight)}
      </div>
      ` : ''}

      ${(paper.tags && paper.tags.length) ? `
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${paper.tags.map((t) => `<span class="status-chip" style="cursor:default"># ${escapeHtml(t)}</span>`).join('')}
        </div>
      ` : ''}

      <div>
        <div class="drawer-section-label">📝 个人科研批注（自动保存并与个人工作台实时同步）</div>
        <textarea id="drawer-note-input" class="note-textarea" placeholder="记录实验参数对比、推导疑问或本组可借鉴的腔参数设计...">${escapeHtml(note)}</textarea>
      </div>

      <div>
        <div class="drawer-section-label" style="display:flex;justify-content:space-between;align-items:center">
          <span>标准 BibTeX 引用（可直接粘贴至 Overleaf）</span>
          <div style="display:flex;gap:6px">
            <button class="card-link-btn" id="drawer-copy-md">复制 Markdown 读书卡</button>
            <button class="card-link-btn orig-link" id="drawer-copy-bib">复制 BibTeX</button>
          </div>
        </div>
        <pre class="bibtex-pre">${escapeHtml(bibtex)}</pre>
      </div>

      ${paper.isCustom ? `
        <div style="padding-top:8px;border-top:1px solid var(--border-subtle)">
          <button class="btn" id="drawer-delete-custom" style="color:var(--accent-rose);border-color:var(--accent-rose)">删除此条自定义收录文献</button>
        </div>
      ` : ''}
    `;

    document.getElementById('drawer-backdrop').classList.add('open');
    document.getElementById('inspector-drawer').classList.add('open');

    // Bind drawer controls
    document.getElementById('drawer-status-select').addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === 'none') delete userState.status[paperId];
      else userState.status[paperId] = val;
      saveUserState();
      renderAll();
      showToast('✓ 阅读状态已同步至工作台');
    });

    document.getElementById('drawer-star-btn').addEventListener('click', () => {
      userState.starred[paperId] = !userState.starred[paperId];
      if (!userState.starred[paperId]) delete userState.starred[paperId];
      saveUserState();
      openDrawer(paperId);
      renderAll();
    });

    const latexBtn = document.getElementById('drawer-copy-latex');
    if (latexBtn) {
      latexBtn.addEventListener('click', () => copyText(paper.formula, ' LaTeX 公式'));
    }

    document.getElementById('drawer-copy-bib').addEventListener('click', () => {
      copyText(bibtex, ' BibTeX 引用');
    });

    document.getElementById('drawer-copy-md').addEventListener('click', () => {
      const md = `### ${paper.zhTitle}\n- **Title**: ${paper.enTitle}\n- **Authors**: ${paper.authors}\n- **Source**: [${paper.source}](${paper.url})\n- **Added**: ${paper.addedAt || '未记录'}\n- **Summary**: ${paper.summary}\n${paper.insight ? `- **Note**: ${paper.insight}\n` : ''}${userState.notes[paperId] ? `- **My Notes**: ${userState.notes[paperId]}\n` : ''}`;
      copyText(md, ' Markdown 文献卡片');
    });

    const noteInput = document.getElementById('drawer-note-input');
    noteInput.addEventListener('input', () => {
      const val = noteInput.value.trim();
      if (val) userState.notes[paperId] = noteInput.value;
      else delete userState.notes[paperId];
      saveUserState();
      renderFeed();
    });

    const delBtn = document.getElementById('drawer-delete-custom');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        userState.customPapers = (userState.customPapers || []).filter((x) => x.id !== paperId);
        saveUserState();
        closeDrawer();
        renderAll();
        showToast('已移除自定义文献');
      });
    }
  }

  function closeDrawer() {
    document.getElementById('drawer-backdrop').classList.remove('open');
    document.getElementById('inspector-drawer').classList.remove('open');
    currentDrawerPaperId = null;
  }

  // Modal helpers
  function openModal(id) {
    document.getElementById('modal-backdrop').classList.add('open');
    document.querySelectorAll('.modal-dialog').forEach((m) => m.classList.remove('open'));
    const target = document.getElementById(id);
    if (target) target.classList.add('open');
  }

  function closeAllModals() {
    document.getElementById('modal-backdrop').classList.remove('open');
    document.querySelectorAll('.modal-dialog').forEach((m) => m.classList.remove('open'));
  }

  // ================= Live arXiv API Radar =================
  function autoClassifyArxivPaper(title, summary) {
    // 按关键词粗分到当前的四个分类；猜不准的进「其他 / 新增」，之后可在卡片里看着改
    const text = (title + ' ' + summary).toLowerCase();
    const has = (...ks) => ks.some((k) => text.includes(k));
    let schematic = 'fp-cavity';
    if (has('fiber cavity', 'fiber-integrated', 'fiber fabry')) schematic = 'fiber-cavity';
    else if (has('rydberg', 'tweezer', 'atom array')) schematic = 'rydberg-cavity';
    if (has('bragg', 'penetration depth', 'coating', 'dbr')) {
      return { category: 'mirror', schematic, platform: 'Mirror / DBR' };
    }
    if (has('nonparaxial', 'non-paraxial', 'fine structure', 'spin-orbit', 'perturbation theory', 'paraxial')) {
      return { category: 'theory', schematic, platform: 'Cavity Mode Theory' };
    }
    if (has('we measure', 'we observe', 'experimentally', 'characteriz', 'we demonstrate', 'we report')) {
      return { category: 'experiment', schematic, platform: 'Cavity Experiment' };
    }
    return { category: 'other', schematic, platform: 'Optical Cavity' };
  }

  // OpenAlex 的摘要是倒排索引 {词: [位置...]}，还原成正文
  function rebuildAbstract(inv) {
    if (!inv) return '';
    const words = [];
    Object.keys(inv).forEach((w) => inv[w].forEach((pos) => { words[pos] = w; }));
    return words.join(' ').replace(/\s+/g, ' ').trim();
  }

  function openAlexToItem(w) {
    const urls = (w.locations || []).map((l) => l.landing_page_url || '').concat([w.doi || '']);
    let arxivId = '';
    urls.forEach((u) => {
      const m = String(u).match(/arxiv\.org\/abs\/(\d{4}\.\d{4,5})/i) || String(u).match(/10\.48550\/arxiv\.(\d{4}\.\d{4,5})/i);
      if (m && !arxivId) arxivId = m[1];
    });
    if (!arxivId || !w.title) return null;
    const names = (w.authorships || []).map((a) => a.author && a.author.display_name).filter(Boolean);
    const authors = names.length > 8 ? names.slice(0, 8).join(', ') + ', et al.' : names.join(', ');
    const title = String(w.title).replace(/\s+/g, ' ').trim();
    const summary = rebuildAbstract(w.abstract_inverted_index);
    const meta = autoClassifyArxivPaper(title, summary);
    return {
      id: 'arxiv-' + arxivId.replace('.', '-'),
      arxivId,
      enTitle: title,
      zhTitle: title,
      authors,
      date: `20${arxivId.slice(0, 2)}-${arxivId.slice(2, 4)}`,
      source: 'arXiv:' + arxivId,
      url: `https://arxiv.org/abs/${arxivId}`,
      pdfUrl: `https://arxiv.org/pdf/${arxivId}`,
      summary: summary.length > 340 ? summary.slice(0, 340) + '...' : (summary || '（OpenAlex 未提供摘要，点「原文」查看）'),
      insight: '',
      addedAt: todayIso(),
      category: meta.category,
      schematic: meta.schematic,
      platform: meta.platform,
      regime: '',
      tags: ['Preprint', arxivId],
      isCustom: true
    };
  }

  async function fetchArxivLive(searchExpr) {
    const statusEl = document.getElementById('arxiv-live-status');
    const listEl = document.getElementById('arxiv-live-results');
    statusEl.textContent = '正在检索最近 12 个月的 arXiv 预印本…';
    listEl.innerHTML = '';

    // 说明：arXiv 官方接口 export.arxiv.org 不带跨域（CORS）响应头，浏览器网页无法直接读取；
    // 这里改用 OpenAlex 开放接口，并限定为 arXiv 收录的条目。OpenAlex 的收录比 arXiv 晚几天。
    // 关键词须全部出现在标题或摘要里；只看最近 12 个月；按日期从新到旧
    const since = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
    const q = String(searchExpr).replace(/[,:|]/g, ' ').trim();
    const common = `locations.source.id:S4306400194,from_publication_date:${since}`;
    const sel = '&per-page=10&select=id,title,publication_date,authorships,locations,doi,abstract_inverted_index';
    const strictUrl = `https://api.openalex.org/works?filter=title_and_abstract.search:${encodeURIComponent(q)},${common}&sort=publication_date:desc${sel}`;
    const looseUrl = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&filter=${common}&sort=relevance_score:desc${sel}`;
    try {
      const getJson = async (u) => {
        const resp = await fetch(u);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      };
      let data = await getJson(strictUrl);
      // 严格匹配不足 3 篇时，退回按相关度排序的宽松检索
      if ((data.results || []).length < 3) data = await getJson(looseUrl);
      // 按 arXiv 编号从新到旧排（编号前四位是提交年月）
      const entries = (data.results || []).map(openAlexToItem).filter(Boolean)
        .sort((x, y) => y.arxivId.localeCompare(x.arxivId));

      if (entries.length === 0) {
        statusEl.textContent = '没有检索到结果，换个英文关键词试试（例如 cavity QED atom array）。';
        return;
      }

      statusEl.textContent = `检索到 ${entries.length} 篇（数据来自 OpenAlex，链接指向 arXiv 原文；摘要为英文原文节选）：`;
      const existingIds = new Set(getAllPapers().map((p) => p.arxivId));
      const parsedItems = entries;

      listEl.innerHTML = parsedItems.map((item, idx) => {
        const already = existingIds.has(item.arxivId);
        return `
          <div class="arxiv-live-item">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:6px">
              <div>
                <span class="platform-badge" style="margin-bottom:6px">${escapeHtml(item.source)} · ${escapeHtml(item.date)}</span>
                <h4 style="margin:4px 0;font-size:15px;font-family:var(--font-serif)">${escapeHtml(item.enTitle)}</h4>
                <div style="font-size:12px;color:var(--text-muted)">${escapeHtml(item.authors)}</div>
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0">
                <a class="card-link-btn" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">原文 ↗</a>
                <button class="btn ${already ? '' : 'btn-primary'}" data-import-idx="${idx}" ${already ? 'disabled' : ''}>
                  ${already ? '✓ 已在库中' : '+ 收入文献库'}
                </button>
              </div>
            </div>
            <p style="margin:6px 0 0;font-size:12.5px;color:var(--text-secondary);line-height:1.55">${escapeHtml(item.summary)}</p>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-import-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = parsedItems[Number(btn.dataset.importIdx)];
          if (!item) return;
          item.addedAt = todayIso();
          userState.customPapers.unshift(item);
          userState.status[item.id] = 'todo';
          saveUserState();
          btn.textContent = '✓ 已收入待精读';
          btn.disabled = true;
          btn.classList.remove('btn-primary');
          renderAll();
          showToast(`✓ 已收录 arXiv:${item.arxivId}`);
        });
      });
    } catch (err) {
      statusEl.textContent = '检索失败（离线，或 OpenAlex 接口暂时不可达）。可以直接去 arxiv.org/list/quant-ph/new 看当天新文，再用「手动添加」录入。';
    }
  }

  // Auto-fill single arXiv ID in Manual Add Modal
  async function autoFillByArxivId() {
    const raw = document.getElementById('add-arxiv-id').value.trim();
    const match = raw.match(/(\d{4}\.\d{4,5})/);
    if (!match) {
      showToast('请输入有效的 arXiv 编号，如 2504.17078');
      return;
    }
    const arxivId = match[1];
    showToast('正在查询元数据…');
    try {
      const resp = await fetch(`https://api.openalex.org/works/https://doi.org/10.48550/arXiv.${encodeURIComponent(arxivId)}?select=id,title,publication_date,authorships,locations,doi,abstract_inverted_index`);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const w = await resp.json();
      if (!w || !w.title) throw new Error('Not found');
      const title = String(w.title).replace(/\s+/g, ' ').trim();
      const summary = rebuildAbstract(w.abstract_inverted_index);
      const authors = (w.authorships || []).map((a) => a.author && a.author.display_name).filter(Boolean).join(', ');
      const date = `20${arxivId.slice(0, 2)}-${arxivId.slice(2, 4)}`;
      const meta = autoClassifyArxivPaper(title, summary);

      document.getElementById('add-en-title').value = title;
      if (!document.getElementById('add-zh-title').value) {
        document.getElementById('add-zh-title').value = title;
      }
      document.getElementById('add-authors').value = authors;
      document.getElementById('add-date').value = date;
      document.getElementById('add-url').value = `https://arxiv.org/abs/${arxivId}`;
      document.getElementById('add-summary').value = summary;
      document.getElementById('add-category').value = meta.category;
      document.getElementById('add-schematic').value = meta.schematic;
      document.getElementById('add-platform').value = meta.platform;
      showToast(`✓ 已自动填充 arXiv:${arxivId}（来自 OpenAlex，保存前核对一下作者）`);
    } catch (e) {
      document.getElementById('add-url').value = `https://arxiv.org/abs/${arxivId}`;
      showToast('没查到元数据（太新的论文 OpenAlex 可能还没收录）。链接已填好，其余请手动填写');
    }
  }

  function renderAll() {
    renderHeaderAndPills();
    renderFeed();
  }

  // Initialization & Event Wiring
  function init() {
    const savedTheme = localStorage.getItem(THEME_KEY) || 'observatory';
    applyTheme(savedTheme);

    document.querySelectorAll('.theme-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themeVal));
    });

    // Search input & '/' shortcut
    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      renderFeed();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInput.focus();
      }
      if (e.key === 'Escape') {
        closeDrawer();
        closeAllModals();
      }
    });

    // Reading status chips
    document.querySelectorAll('.status-chip[data-st]').forEach((chip) => {
      chip.addEventListener('click', () => {
        activeStatusFilter = chip.dataset.st;
        renderAll();
      });
    });

    // Layout mode switcher (Grid / Mobile Portrait / Compact)
    document.querySelectorAll('.layout-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        layoutMode = btn.dataset.layout;
        document.querySelectorAll('.layout-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderFeed();
      });
    });

    // Drawer & Modal close wiring
    document.getElementById('drawer-close-btn').addEventListener('click', closeDrawer);
    document.getElementById('drawer-backdrop').addEventListener('click', closeDrawer);
    document.getElementById('modal-backdrop').addEventListener('click', closeAllModals);
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', closeAllModals);
    });

    // Critique modal button
    document.getElementById('open-critique-btn').addEventListener('click', () => openModal('critique-modal'));

    // arXiv Radar modal button
    document.getElementById('open-arxiv-btn').addEventListener('click', () => {
      openModal('arxiv-modal');
    });

    document.querySelectorAll('[data-arxiv-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.arxivPreset;
        document.getElementById('arxiv-query-input').value = q;
        fetchArxivLive(q);
      });
    });

    document.getElementById('arxiv-fetch-btn').addEventListener('click', () => {
      const q = document.getElementById('arxiv-query-input').value.trim();
      if (q) fetchArxivLive(q);
    });

    // Add / Export modal
    document.getElementById('open-add-btn').addEventListener('click', () => openModal('add-modal'));
    document.getElementById('btn-autofill-arxiv').addEventListener('click', autoFillByArxivId);

    document.getElementById('add-paper-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const urlVal = document.getElementById('add-url').value.trim();
      if (!urlVal) {
        showToast('必须提供真实原文链接（死规矩：杜绝无来源条目）');
        return;
      }
      const arxivId = document.getElementById('add-arxiv-id').value.trim();
      const zhTitle = document.getElementById('add-zh-title').value.trim();
      const enTitle = document.getElementById('add-en-title').value.trim() || zhTitle;
      const newPaper = {
        id: 'custom-' + Date.now(),
        category: document.getElementById('add-category').value,
        schematic: document.getElementById('add-schematic').value,
        zhTitle,
        enTitle,
        authors: document.getElementById('add-authors').value.trim() || 'Unknown Authors',
        date: document.getElementById('add-date').value.trim() || new Date().toISOString().slice(0, 7),
        source: arxivId ? `arXiv:${arxivId}` : '手动添加',
        arxivId,
        url: urlVal,
        pdfUrl: arxivId ? `https://arxiv.org/pdf/${arxivId}` : '',
        platform: document.getElementById('add-platform').value.trim() || 'Cavity QED',
        formula: document.getElementById('add-formula').value.trim(),
        summary: document.getElementById('add-summary').value.trim(),
        insight: document.getElementById('add-insight').value.trim(),
        addedAt: todayIso(),
        isCustom: true
      };
      userState.customPapers.unshift(newPaper);
      userState.status[newPaper.id] = 'todo';
      saveUserState();
      e.target.reset();
      closeAllModals();
      renderAll();
      showToast(`✓ 已收录（加入时间 ${todayIso()}）`);
    });

    // Export BibTeX All & Export JSON
    document.getElementById('export-all-bib-btn').addEventListener('click', () => {
      const allBib = getAllPapers().map(buildBibTeX).join('\n\n');
      downloadFile('cavity-qed-collection.bib', allBib, 'text/plain');
      showToast('✓ 已导出全部文献 BibTeX (.bib)');
    });

    document.getElementById('export-json-btn').addEventListener('click', () => {
      const payload = JSON.stringify({ papers: getAllPapers(), userState }, null, 2);
      downloadFile('cavity-qed-backup.json', payload, 'application/json');
      showToast('✓ 已导出文献与批注备份 (.json)');
    });

    renderAll();

    // Handle deep link hashes from Workbench (#paper=..., #cat=..., #action=arxiv)
    handleUrlHash();
    window.addEventListener('hashchange', handleUrlHash);
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime + ';charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function handleUrlHash() {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const params = new URLSearchParams(hash);
    if (params.get('cat')) {
      activeCategory = params.get('cat');
      renderAll();
    }
    if (params.get('paper')) {
      const pid = params.get('paper');
      setTimeout(() => openDrawer(pid), 120);
    }
    if (params.get('action') === 'arxiv') {
      setTimeout(() => {
        openModal('arxiv-modal');
        fetchArxivLive(document.getElementById('arxiv-query-input').value.trim() || 'cavity QED');
      }, 120);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
  // Re-render math once KaTeX script finishes defer loading
  window.addEventListener('load', () => renderAll());
})();
