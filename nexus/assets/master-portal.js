/**
 * Nexus OS — Master Personal Digital Portal Engine
 * Integrates: Research Sub-Workbench Gateway, Personal Ledger & Reimbursements,
 * AI Frontier & Daily News Stream, Daily Todos, Countdowns, and Custom Web Apps.
 */
(function () {
  const THEME_KEY = 'cqed_suite_theme';
  const MASTER_STATE_KEY = 'nexus_master_portal_v1';
  const LIT_STATE_KEY = 'cqed_pulse_user_state_v1';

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

  function loadMasterState() {
    const def = window.NEXUS_MASTER_CONFIG || {};
    try {
      const raw = localStorage.getItem(MASTER_STATE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          ledger: p.ledger || JSON.parse(JSON.stringify(def.ledger)),
          dailySites: Array.isArray(p.dailySites) ? p.dailySites : JSON.parse(JSON.stringify(def.dailySites || [])),
          todos: Array.isArray(p.todos) ? p.todos : JSON.parse(JSON.stringify(def.defaultTodos || [])),
          countdowns: Array.isArray(p.countdowns) ? p.countdowns : JSON.parse(JSON.stringify(def.defaultCountdowns || [])),
          expenses: Array.isArray(p.expenses) ? p.expenses : JSON.parse(JSON.stringify(def.defaultQuickExpenses || []))
        };
      }
    } catch (e) {}
    return {
      ledger: JSON.parse(JSON.stringify(def.ledger || {})),
      dailySites: JSON.parse(JSON.stringify(def.dailySites || [])),
      todos: JSON.parse(JSON.stringify(def.defaultTodos || [])),
      countdowns: JSON.parse(JSON.stringify(def.defaultCountdowns || [])),
      expenses: JSON.parse(JSON.stringify(def.defaultQuickExpenses || []))
    };
  }

  let state = loadMasterState();

  function saveState() {
    try { localStorage.setItem(MASTER_STATE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function isoToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function normDate(s) {
    const v = String(s || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    if (/^\d{2}-\d{2}$/.test(v)) return `${new Date().getFullYear()}-${v}`;
    return isoToday();
  }

  // Synced Research Telemetry
  function renderResearchTelemetry() {
    const basePapers = window.CAVITY_QED_DEFAULT_PAPERS || [];
    let litState = null;
    try {
      const raw = localStorage.getItem(LIT_STATE_KEY);
      if (raw) litState = JSON.parse(raw);
    } catch (e) {}
    const customCount = litState?.customPapers?.length || 0;
    const totalPapers = basePapers.length + customCount;
    const queueCount = litState?.status
      ? Object.values(litState.status).filter((v) => v === 'todo' || v === 'reading').length
      : 0;
    document.getElementById('res-stat-badge').textContent = `馆藏 ${totalPapers} 篇 · 待精读 ${queueCount} 篇`;
  }

  // Personal Ledger Card & Quick Expense / Reimbursement Tracker
  function renderLedger() {
    const l = state.ledger;
    const goBtn = document.getElementById('ledger-open-link');
    // 没有在这台设备上绑定过地址时，用默认的本机地址（ledger 的 start.bat 启动后就是它）
    const defUrl = (window.NEXUS_MASTER_CONFIG && window.NEXUS_MASTER_CONFIG.ledger && window.NEXUS_MASTER_CONFIG.ledger.url) || '';
    const ledgerUrl = l.url || defUrl;
    goBtn.href = ledgerUrl || '#';
    goBtn.textContent = '打开我的记账本 ↗';
    const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)/.test(ledgerUrl);
    document.getElementById('ledger-url-hint').textContent = isLocal
      ? `${ledgerUrl}（本机地址：只在运行记账本的那台电脑上能打开；手机上点「绑定记账本」换成 ts.net 地址）`
      : (ledgerUrl || '未绑定');

    const cur = l.currency || '€';
    const budget = Number(l.monthlyBudget) || 0;
    // 只统计当月：date 为 YYYY-MM-DD（旧数据 MM-DD 视为今年）
    const ym = isoToday().slice(0, 7);
    const monthExpenses = state.expenses.filter((x) => normDate(x.date).startsWith(ym));
    const totalSpent = monthExpenses.reduce((acc, x) => acc + (Number(x.amount) || 0), 0);
    // 待报销跨月累计：垫付的钱没报下来之前一直算
    const reimbTotal = state.expenses.filter((x) => x.reimbursable).reduce((acc, x) => acc + (Number(x.amount) || 0), 0);

    document.getElementById('ledger-month-label').textContent = `${Number(ym.slice(5))} 月随手记累计`;
    document.getElementById('ledger-spent').textContent = `${cur}${totalSpent.toFixed(2)}`;
    document.getElementById('ledger-budget').textContent = budget > 0 ? `/ 预算 ${cur}${budget}` : '';
    document.getElementById('ledger-reimb').textContent = `待报销 ${cur}${reimbTotal.toFixed(2)}`;
    const pct = budget > 0 ? Math.min(100, (totalSpent / budget) * 100) : 0;
    document.getElementById('ledger-bar-track').style.display = budget > 0 ? '' : 'none';
    document.getElementById('ledger-bar-fill').style.width = `${pct.toFixed(1)}%`;
    document.getElementById('ledger-bar-fill').style.background = budget > 0 && totalSpent > budget ? 'var(--accent-rose)' : '';

    const listEl = document.getElementById('expense-list');
    // 列表显示：当月全部 + 更早但仍待报销的条目
    const shown = state.expenses.filter((x) => normDate(x.date).startsWith(ym) || x.reimbursable);
    listEl.innerHTML = shown.map((ex) => `
      <div class="expense-row">
        <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
          <strong>${escapeHtml(ex.item)}</strong>
          ${ex.reimbursable ? `<button type="button" data-settle-exp="${escapeHtml(ex.id)}" title="点一下标记为已报销" style="cursor:pointer;background:none;font-size:10.5px;color:var(--accent-cyan);margin-left:5px;border:1px solid var(--border-accent);padding:1px 5px;border-radius:999px">待报销 ✓?</button>` : ''}
          <span style="font-size:11px;color:var(--text-muted);margin-left:4px">${escapeHtml(normDate(ex.date).slice(5))}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
          <span style="font-family:var(--font-mono);font-weight:700;color:var(--accent-amber)">${cur}${Number(ex.amount).toFixed(2)}</span>
          <button class="btn" style="padding:2px 6px;font-size:11px" data-del-exp="${escapeHtml(ex.id)}" title="删除">✕</button>
        </div>
      </div>
    `).join('') || '<div style="font-size:12px;color:var(--text-muted);padding:6px">本月还没有随手记。在上面输入「项目 + 金额」回车即可。</div>';

    listEl.querySelectorAll('[data-settle-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.expenses.find((e) => e.id === btn.dataset.settleExp);
        if (item) item.reimbursable = false;
        saveState();
        renderLedger();
        showToast('✓ 已标记为报销完成');
      });
    });

    listEl.querySelectorAll('[data-del-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.expenses = state.expenses.filter((e) => e.id !== btn.dataset.delExp);
        saveState();
        renderLedger();
      });
    });
  }

  // AI 与科技资讯：优先联网取实时数据（Hacker News 官方搜索接口），失败时退回站内常驻专题
  const FEED_CACHE_KEY = 'nexus_live_feed_cache_v1';
  const FEED_TTL_MS = 30 * 60 * 1000;

  function hnAgo(ts) {
    const h = Math.max(0, (Date.now() / 1000 - ts) / 3600);
    return h < 1 ? '刚刚' : h < 24 ? `${Math.round(h)} 小时前` : `${Math.round(h / 24)} 天前`;
  }

  function hnItemHtml(hit) {
    const link = hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
    let host = 'news.ycombinator.com';
    try { host = new URL(link).hostname.replace(/^www\./, ''); } catch (e) {}
    return `
      <a class="feed-mini-item" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">
        <div style="font-weight:600;font-size:13.3px;line-height:1.4;margin-bottom:3px">${escapeHtml(hit.title)}</div>
        <div style="font-size:11.5px;color:var(--text-muted);font-family:var(--font-mono)">${escapeHtml(host)} · ▲${hit.points || 0} · ${hnAgo(hit.created_at_i)}</div>
      </a>`;
  }

  function renderStaticFallback() {
    const items = window.DAILY_PULSE_ITEMS || [];
    const aiItems = items.filter((x) => x.category !== 'tech-daily').slice(0, 3);
    const newsItems = items.filter((x) => x.category === 'tech-daily').slice(0, 2);
    const row = (it) => `
      <a class="feed-mini-item" href="${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer">
        <div style="font-weight:600;font-size:13.3px;line-height:1.4;margin-bottom:3px">${escapeHtml(it.title)}</div>
        <div style="font-size:11.5px;color:var(--text-muted)">常驻专题 · ${escapeHtml(it.source)} ↗</div>
      </a>`;
    document.getElementById('ai-mini-feed').innerHTML = aiItems.map(row).join('');
    document.getElementById('news-mini-feed').innerHTML = newsItems.map(row).join('');
    document.getElementById('ai-feed-status').textContent = '离线 · 显示常驻专题';
    document.getElementById('news-feed-status').textContent = '离线 · 显示常驻专题';
  }

  function paintLive(data) {
    document.getElementById('ai-mini-feed').innerHTML = data.ai.map(hnItemHtml).join('') ||
      '<div style="font-size:12px;color:var(--text-muted)">过去 48 小时没有高热度 AI 条目</div>';
    document.getElementById('news-mini-feed').innerHTML = data.front.map(hnItemHtml).join('');
    const t = new Date(data.at);
    const hhmm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
    document.getElementById('ai-feed-status').textContent = `实时 · 过去 48h 热门 · ${hhmm} 更新`;
    document.getElementById('news-feed-status').textContent = `实时 · HN 首页 · ${hhmm} 更新`;
  }

  async function renderIntelStreams(force) {
    const outlets = (window.DAILY_PULSE_OUTLETS || []).slice(0, 6);
    document.getElementById('media-pills-grid').innerHTML = outlets.map((o) => `
      <a class="media-pill-card" href="${escapeHtml(o.url)}" target="_blank" rel="noopener noreferrer">
        <span style="font-weight:600">${escapeHtml(o.name)}</span>
        <span style="font-size:11px;opacity:0.7">↗</span>
      </a>
    `).join('');

    if (!force) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(FEED_CACHE_KEY) || 'null');
        if (cached && Date.now() - cached.at < FEED_TTL_MS) { paintLive(cached); return; }
      } catch (e) {}
    }
    document.getElementById('ai-feed-status').textContent = '正在联网获取…';
    document.getElementById('news-feed-status').textContent = '正在联网获取…';

    try {
      const since = Math.floor(Date.now() / 1000) - 48 * 3600;
      const base = 'https://hn.algolia.com/api/v1/search';
      const getJson = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
      const aiQueries = ['AI', 'LLM', 'OpenAI', 'Anthropic'];
      const [front, ...aiResults] = await Promise.all([
        getJson(`${base}?tags=front_page&hitsPerPage=5`),
        ...aiQueries.map((q) => getJson(`${base}?tags=story&query=${encodeURIComponent(q)}&numericFilters=${encodeURIComponent(`created_at_i>${since},points>40`)}&hitsPerPage=8`))
      ]);
      const seen = new Set();
      const ai = [];
      aiResults.forEach((r) => (r.hits || []).forEach((h) => {
        if (!seen.has(h.objectID) && h.title) { seen.add(h.objectID); ai.push(h); }
      }));
      ai.sort((a, b) => (b.points || 0) - (a.points || 0));
      const pick = (h) => ({ objectID: h.objectID, title: h.title, url: h.url, points: h.points, created_at_i: h.created_at_i });
      const data = { at: Date.now(), ai: ai.slice(0, 4).map(pick), front: (front.hits || []).filter((h) => h.title).slice(0, 4).map(pick) };
      try { sessionStorage.setItem(FEED_CACHE_KEY, JSON.stringify(data)); } catch (e) {}
      paintLive(data);
    } catch (e) {
      renderStaticFallback();
    }
  }

  // Todos, Countdowns & Daily Sites
  function renderLifeRow() {
    // Todos
    const doneCount = state.todos.filter((t) => t.done).length;
    document.getElementById('todo-progress').textContent = `${doneCount}/${state.todos.length}`;
    const todoEl = document.getElementById('todo-list');
    const todosSorted = state.todos.filter((t) => !t.done).concat(state.todos.filter((t) => t.done));
    document.getElementById('clear-done-btn').style.display = doneCount ? '' : 'none';
    todoEl.innerHTML = todosSorted.map((t) => `
      <div class="todo-row ${t.done ? 'done' : ''}">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;flex:1;min-width:0">
          <input type="checkbox" ${t.done ? 'checked' : ''} data-toggle-todo="${escapeHtml(t.id)}" />
          <span style="overflow:hidden;text-overflow:ellipsis">${escapeHtml(t.text)}</span>
        </label>
        <button class="btn" style="padding:2px 6px;font-size:11px" data-del-todo="${escapeHtml(t.id)}">✕</button>
      </div>
    `).join('') || '<div style="font-size:12px;color:var(--text-muted);padding:6px">没有待办。早上花一分钟写下今天最重要的 3 件事。</div>';

    todoEl.querySelectorAll('[data-toggle-todo]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const item = state.todos.find((x) => x.id === cb.dataset.toggleTodo);
        if (item) item.done = cb.checked;
        saveState();
        renderLifeRow();
      });
    });
    todoEl.querySelectorAll('[data-del-todo]').forEach((b) => {
      b.addEventListener('click', () => {
        state.todos = state.todos.filter((x) => x.id !== b.dataset.delTodo);
        saveState();
        renderLifeRow();
      });
    });

    // Countdowns
    const now = new Date();
    const cdEl = document.getElementById('countdown-list');
    const cdSorted = state.countdowns.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    cdEl.innerHTML = cdSorted.map((c) => {
      const target = new Date(c.date + 'T00:00:00');
      const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const diffDays = Math.round((target - today0) / (1000 * 60 * 60 * 24));
      const label = diffDays > 0 ? `${diffDays} 天` : diffDays === 0 ? '就是今天' : `已过 ${Math.abs(diffDays)} 天`;
      return `
        <div class="countdown-row">
          <div>
            <strong style="font-size:13px;display:block">${escapeHtml(c.title)}</strong>
            <span style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono)">${escapeHtml(c.date)} · ${escapeHtml(c.tag || '日程')}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="days-badge">${label}</span>
            <button class="btn" style="padding:2px 6px;font-size:11px" data-del-cd="${escapeHtml(c.id)}">✕</button>
          </div>
        </div>
      `;
    }).join('') || '<div style="font-size:12px;color:var(--text-muted);padding:6px">还没有倒数日。把论文提交日、组会、报销截止加进来。</div>';
    cdEl.querySelectorAll('[data-del-cd]').forEach((b) => {
      b.addEventListener('click', () => {
        state.countdowns = state.countdowns.filter((x) => x.id !== b.dataset.delCd);
        saveState();
        renderLifeRow();
      });
    });

    // Daily Custom Sites
    const dsEl = document.getElementById('daily-sites-grid');
    dsEl.innerHTML = state.dailySites.map((s) => {
      const isExt = /^https?:/.test(s.url);
      return `
        <div class="daily-site-tile">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span style="font-size:10.5px;font-family:var(--font-mono);color:var(--accent-cyan)">${escapeHtml(s.badge || '日常')}</span>
            <button class="btn" style="padding:1px 6px;font-size:11px" data-edit-daily="${escapeHtml(s.id)}" title="编辑或删除">✎</button>
          </div>
          <a href="${escapeHtml(s.url)}" ${isExt ? 'target="_blank" rel="noopener noreferrer"' : ''} style="font-weight:700;font-size:13.6px">
            ${escapeHtml(s.name)} <span style="color:var(--accent-cyan);font-size:11px">↗</span>
          </a>
          <span style="font-size:11.5px;color:var(--text-muted);line-height:1.42">${escapeHtml(s.desc)}</span>
        </div>
      `;
    }).join('');

    dsEl.querySelectorAll('[data-edit-daily]').forEach((b) => {
      b.addEventListener('click', () => openDailySiteModal(b.dataset.editDaily));
    });
  }

  // World Clocks & Greeting
  function initClocksAndPomo() {
    function tick() {
      const now = new Date();
      const fmt = (tz) => new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }).format(now);
      const localStr = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
      let bj = localStr;
      try { bj = fmt('Asia/Shanghai'); } catch (e) {}
      document.getElementById('world-clocks').textContent = `本地 ${localStr} · 北京 ${bj}`;

      const h = now.getHours();
      const greet = h < 6 ? '夜深了' : h < 12 ? '早上好 · 先写下今天最重要的 3 件事' : h < 18 ? '下午好' : '晚上好 · 收尾：勾掉待办，补记今天的开销';
      document.getElementById('master-greeting').textContent = greet;
      const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()];
      document.getElementById('today-line').textContent = `${isoToday()} · ${wd}`;
    }
    tick();
    setInterval(tick, 15000);

    // Pomodoro
    let sec = 25 * 60, run = false, tid = null;
    const btn = document.getElementById('pomo-btn');
    const draw = () => {
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      btn.textContent = run ? `🔥 专注 ${m}:${s}` : `🍅 专注 ${m}:${s}`;
    };
    btn.addEventListener('click', () => {
      run = !run;
      if (run) {
        tid = setInterval(() => {
          sec--;
          if (sec <= 0) { clearInterval(tid); run = false; sec = 25 * 60; showToast('🎉 25 分钟深度专注完成！'); }
          draw();
        }, 1000);
      } else clearInterval(tid);
      draw();
    });
  }

  // Modals
  function openModal(id) {
    document.getElementById('modal-backdrop').classList.add('open');
    document.querySelectorAll('.modal-dialog').forEach((m) => m.classList.remove('open'));
    document.getElementById(id)?.classList.add('open');
  }
  function closeModals() {
    document.getElementById('modal-backdrop').classList.remove('open');
    document.querySelectorAll('.modal-dialog').forEach((m) => m.classList.remove('open'));
  }

  function openDailySiteModal(siteId) {
    const delBtn = document.getElementById('ds-delete-btn');
    if (siteId) {
      const s = state.dailySites.find((x) => x.id === siteId);
      if (!s) return;
      document.getElementById('ds-id').value = s.id;
      document.getElementById('ds-name').value = s.name;
      document.getElementById('ds-url').value = s.url;
      document.getElementById('ds-badge').value = s.badge || '日常网页';
      document.getElementById('ds-desc').value = s.desc || '';
      delBtn.style.display = 'inline-flex';
    } else {
      document.getElementById('daily-site-form').reset();
      document.getElementById('ds-id').value = '';
      delBtn.style.display = 'none';
    }
    openModal('daily-site-modal');
  }

  // Universal Command+K across ALL 6 ecosystem sites!
  function openCmdK(initialQ) {
    openModal('cmdk-modal');
    const inp = document.getElementById('cmdk-input');
    inp.value = initialQ || '';
    renderCmdK(inp.value);
    setTimeout(() => inp.focus(), 40);
  }

  function renderCmdK(query) {
    const q = query.trim().toLowerCase();
    const coreSpaces = [
      { name: '⚛ 量子科研专属工作台 (Resonance Research Hub)', desc: '串联论文、知识图谱、学术主页、实验代码舱五大科研板块', url: './research/index.html', tag: '核心空间' },
      { name: '📄 01 论文板块 · 腔光脉搏 (CavityQED Pulse)', desc: '腔-原子相互作用与量子计算文献周刊 + arXiv 实时雷达', url: './research/literature/index.html', tag: '科研板块' },
      { name: '🕸 02 知识图谱 · 经纬·天枢', desc: '学术脉络星图（已部署的独立站点）', url: '../jingwei-tianshu/', tag: '科研板块' },
      { name: '🎓 03 我的个人学术主页 (Academic Profile)', desc: '研究方向图解、发表论文、报告与个人履历', url: './research/academic/index.html', tag: '科研板块' },
      { name: '🧪 04 实验工具页 · 多代码库工作舱 (Lab Codebase Studio)', desc: 'F-P 腔模式匹配设计、光谱拟合与本地上传 Python/Web 代码库直接运行', url: './research/lab-tools/index.html', tag: '科研板块' },
      { name: '💰 我的记账本', desc: document.getElementById('ledger-open-link').href, url: document.getElementById('ledger-open-link').href, tag: '财务管理' },
      { name: '🤖 万象风向标 · AI 发展近况与每日早报', desc: '大模型进展、Coding Agent、Hacker News 全球实时科技榜', url: './daily-pulse/index.html', tag: '日常资讯' }
    ];

    const dailyLinks = state.dailySites.map((s) => ({ name: s.name, desc: s.desc, url: s.url, tag: s.badge || '日常' }));
    const papers = (window.CAVITY_QED_DEFAULT_PAPERS || []).map((p) => ({
      name: `📄 ${p.zhTitle}`,
      desc: `${p.source} · ${p.authors}`,
      url: `./research/literature/index.html#paper=${encodeURIComponent(p.id)}`,
      tag: '腔 QED 文献'
    }));

    const all = coreSpaces.concat(dailyLinks).concat(papers).filter((item) => {
      if (!q) return item.tag !== '腔 QED 文献';
      return (item.name + ' ' + item.desc + ' ' + item.tag).toLowerCase().includes(q);
    }).slice(0, 14);

    document.getElementById('cmdk-results').innerHTML = all.map((it) => `
      <a class="cmdk-item" href="${escapeHtml(it.url)}" ${/^https?:/.test(it.url) ? 'target="_blank" rel="noopener noreferrer"' : ''}>
        <div style="min-width:0">
          <strong style="font-size:13.5px;display:block">${escapeHtml(it.name)}</strong>
          <span style="font-size:11.5px;color:var(--text-muted)">${escapeHtml(it.desc)}</span>
        </div>
        <span style="font-family:var(--font-mono);font-size:11px;color:var(--accent-cyan);flex-shrink:0">${escapeHtml(it.tag)} →</span>
      </a>
    `).join('');
  }

  // Omni-Search Engine Execution
  let activeEngine = 'nexus';
  function runOmni(val) {
    const q = val.trim();
    if (!q) { openCmdK(''); return; }
    if (/^\d{4}\.\d{4,5}(v\d+)?$/.test(q)) {
      window.open(`https://arxiv.org/abs/${q}`, '_blank', 'noopener');
      return;
    }
    if (activeEngine === 'nexus') openCmdK(q);
    else if (activeEngine === 'web') window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, '_blank', 'noopener');
    else if (activeEngine === 'github') window.open(`https://github.com/search?q=${encodeURIComponent(q)}`, '_blank', 'noopener');
    else if (activeEngine === 'arxiv') window.open(`https://arxiv.org/search/?query=${encodeURIComponent(q)}&searchtype=all`, '_blank', 'noopener');
  }

  // 备份 / 恢复：把整套站点存在本机浏览器里的数据打包成一个 JSON 文件，换电脑或手机时导入
  const SUITE_KEYS = [
    'cqed_suite_theme',
    'nexus_master_portal_v1',
    'cqed_pulse_user_state_v1',
    'resonance_research_hub_v2',
    'cqed_workbench_scratchpad_v1',
    'nexus_academic_profile_v1',
    'nexus_lab_repos_v1'
  ];

  function exportBackup() {
    const data = {};
    SUITE_KEYS.forEach((k) => {
      const v = localStorage.getItem(k);
      if (v !== null) data[k] = v;
    });
    const payload = { app: 'nexus-suite', version: 1, exportedAt: new Date().toISOString(), data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nexus-backup-${isoToday()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    try { localStorage.setItem('nexus_last_backup_at', isoToday()); } catch (e) {}
    showToast('✓ 已下载备份文件（含记账、待办、链接、文献标记与便签）');
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const payload = JSON.parse(String(reader.result));
        if (!payload || payload.app !== 'nexus-suite' || typeof payload.data !== 'object') throw new Error('不是本站的备份文件');
        if (!window.confirm(`将用 ${String(payload.exportedAt).slice(0, 10)} 的备份覆盖本机浏览器里的现有数据，确定吗？`)) return;
        SUITE_KEYS.forEach((k) => {
          if (typeof payload.data[k] === 'string') localStorage.setItem(k, payload.data[k]);
        });
        window.location.reload();
      } catch (e) {
        showToast('恢复失败：' + (e.message || '文件格式不对'));
      }
    };
    reader.readAsText(file);
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(localStorage.getItem(THEME_KEY) || 'observatory');
    document.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.themeVal)));

    initClocksAndPomo();
    renderResearchTelemetry();
    renderLedger();
    renderIntelStreams(false);
    renderLifeRow();
    document.getElementById('refresh-feed-btn').addEventListener('click', () => renderIntelStreams(true));
    document.getElementById('clear-done-btn').addEventListener('click', () => {
      state.todos = state.todos.filter((t) => !t.done);
      saveState();
      renderLifeRow();
    });

    window.addEventListener('focus', renderResearchTelemetry);

    // Omni Search
    document.querySelectorAll('.engine-pill').forEach((p) => {
      p.addEventListener('click', () => {
        activeEngine = p.dataset.eng;
        document.querySelectorAll('.engine-pill').forEach((x) => x.classList.toggle('active', x === p));
      });
    });
    document.getElementById('omni-form').addEventListener('submit', (e) => {
      e.preventDefault();
      runOmni(document.getElementById('omni-input').value);
    });

    // Quick Expense Submit & CSV Export & Ledger URL Edit
    document.getElementById('quick-expense-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const item = document.getElementById('exp-item').value.trim();
      const amt = parseFloat(document.getElementById('exp-amount').value);
      const reimb = document.getElementById('exp-reimb').checked;
      if (!item || isNaN(amt)) return;
      state.expenses.unshift({
        id: 'ex-' + Date.now(),
        item,
        amount: amt,
        reimbursable: reimb,
        date: isoToday()
      });
      saveState();
      e.target.reset();
      renderLedger();
      showToast('✓ 已记一笔');
    });

    document.getElementById('export-ledger-csv').addEventListener('click', () => {
      const rows = ['日期,项目,金额,是否待报销'].concat(
        state.expenses.map((x) => `${normDate(x.date)},"${String(x.item).replace(/"/g, '""')}",${x.amount},${x.reimbursable ? '是' : '否'}`)
      );
      const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'nexus-quick-ledger.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('✓ 已导出记账 CSV 表格');
    });

    document.getElementById('edit-ledger-btn').addEventListener('click', () => {
      document.getElementById('ledger-url-input').value = state.ledger.url || '';
      document.getElementById('ledger-budget-input').value = state.ledger.monthlyBudget || 0;
      document.getElementById('ledger-currency-input').value = state.ledger.currency || '€';
      openModal('ledger-modal');
    });

    document.getElementById('ledger-config-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.ledger.url = document.getElementById('ledger-url-input').value.trim();
      state.ledger.monthlyBudget = Math.max(0, Number(document.getElementById('ledger-budget-input').value) || 0);
      state.ledger.currency = document.getElementById('ledger-currency-input').value || '€';
      saveState();
      renderLedger();
      closeModals();
      showToast('✓ 已保存记账本设置');
    });

    // Add Todo
    document.getElementById('add-todo-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('new-todo-input');
      if (!inp.value.trim()) return;
      state.todos.unshift({ id: 'td-' + Date.now(), text: inp.value.trim(), done: false });
      inp.value = '';
      saveState();
      renderLifeRow();
    });

    // Add Countdown
    document.getElementById('add-cd-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('cd-title-input').value.trim();
      const date = document.getElementById('cd-date-input').value;
      if (!title || !date) return;
      state.countdowns.push({ id: 'cd-' + Date.now(), title, date, tag: '节点' });
      e.target.reset();
      saveState();
      renderLifeRow();
    });

    // Daily Site Modal
    document.getElementById('inline-add-daily-btn').addEventListener('click', () => openDailySiteModal(null));

    document.getElementById('daily-site-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('ds-id').value;
      const obj = {
        id: id || ('ds-' + Date.now()),
        name: document.getElementById('ds-name').value.trim(),
        url: document.getElementById('ds-url').value.trim(),
        badge: document.getElementById('ds-badge').value.trim() || '日常网页',
        desc: document.getElementById('ds-desc').value.trim()
      };
      if (id) {
        const idx = state.dailySites.findIndex((x) => x.id === id);
        if (idx >= 0) state.dailySites[idx] = obj;
      } else {
        state.dailySites.push(obj);
      }
      saveState();
      renderLifeRow();
      closeModals();
      showToast('✓ 日常网页链接已保存');
    });

    document.getElementById('ds-delete-btn').addEventListener('click', () => {
      const id = document.getElementById('ds-id').value;
      state.dailySites = state.dailySites.filter((x) => x.id !== id);
      saveState();
      renderLifeRow();
      closeModals();
    });

    // Cmd+K & Export
    document.getElementById('open-cmdk-btn').addEventListener('click', () => openCmdK(''));
    document.getElementById('cmdk-input').addEventListener('input', (e) => renderCmdK(e.target.value));
    document.getElementById('backup-btn').addEventListener('click', exportBackup);
    document.getElementById('restore-input').addEventListener('change', (e) => {
      if (e.target.files[0]) importBackup(e.target.files[0]);
      e.target.value = '';
    });

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdK(''); }
      if (e.key === 'Escape') closeModals();
    });

    document.getElementById('modal-backdrop').addEventListener('click', closeModals);
    document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModals));
  });
})();
