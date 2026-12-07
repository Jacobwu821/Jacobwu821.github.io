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

  // 记账卡片：直接读写「星轨账本」(nexus/ledger/) 的数据，不再另存一份随手记
  const LEDGER_KEY = 'aether_ledger_cosmos_v1';
  const LEDGER_CUR = '¥';
  const REIMB_TAG = '待报销';

  // 每次读写前都从 localStorage 重新读一遍，避免用旧数据覆盖记账本页面里刚记的账
  function ledgerStore() {
    const S = window.Aether && window.Aether.Store;
    if (!S) return null;
    S.state = S.loadState();
    return S;
  }

  // 把旧版首页「随手记」里的条目搬进记账本（只做一次）
  function migrateOldQuickExpenses(S) {
    if (!Array.isArray(state.expenses) || state.expenses.length === 0) return;
    state.expenses.slice().reverse().forEach((x) => {
      const amt = Number(x.amount) || 0;
      if (amt <= 0) return;
      const guess = window.Aether.NLP.parseNaturalInput(`${x.item} ${amt}`);
      S.addTransaction({
        type: 'expense',
        amount: amt,
        category: guess.category,
        account: guess.account,
        mood: guess.mood,
        date: normDate(x.date),
        title: String(x.item || '随手记'),
        tags: x.reimbursable ? [REIMB_TAG] : []
      });
    });
    state.expenses = [];
    saveState();
  }

  function renderLedger() {
    const listEl = document.getElementById('expense-list');
    const hintEl = document.getElementById('ledger-url-hint');
    const S = ledgerStore();
    if (!S) {
      hintEl.textContent = '记账本脚本没有加载出来，刷新页面再试。';
      listEl.innerHTML = '';
      return;
    }
    migrateOldQuickExpenses(S);

    const st = S.state;
    const txs = st.transactions || [];
    const ym = isoToday().slice(0, 7);
    const sum = (arr) => arr.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
    const isReimb = (t) => t.type === 'expense' && (t.tags || []).includes(REIMB_TAG);
    const monthTx = txs.filter((t) => String(t.date).startsWith(ym));
    const spent = sum(monthTx.filter((t) => t.type === 'expense'));
    const income = sum(monthTx.filter((t) => t.type === 'income'));
    const reimbTotal = sum(txs.filter(isReimb)); // 跨月累计：没报下来之前一直算
    const budget = Number(st.settings && st.settings.monthlyBudget) || 0;
    const money = (v) => `${LEDGER_CUR}${Number(v).toFixed(2)}`;

    document.getElementById('ledger-month-label').textContent = `${Number(ym.slice(5))} 月支出`;
    document.getElementById('ledger-spent').textContent = money(spent);
    document.getElementById('ledger-income').textContent = `收入 ${money(income)}`;
    document.getElementById('ledger-reimb').textContent = `待报销 ${money(reimbTotal)}`;
    document.getElementById('ledger-budget').textContent = budget > 0 ? `/ 月预算 ${LEDGER_CUR}${budget}` : '';
    const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0;
    document.getElementById('ledger-bar-track').style.display = budget > 0 ? '' : 'none';
    document.getElementById('ledger-bar-fill').style.width = `${pct.toFixed(1)}%`;
    document.getElementById('ledger-bar-fill').style.background = budget > 0 && spent > budget ? 'var(--accent-rose)' : '';
    hintEl.textContent = `共 ${txs.length} 笔 · 数据只存在这台设备的这个浏览器里 · 预算、图表和明细在记账本里看`;

    const hasDemo = txs.some((t) => String(t.id).startsWith('tx_demo_'));
    document.getElementById('ledger-demo-notice').style.display = hasDemo ? '' : 'none';

    // 列表：本月最近 6 笔 + 更早但仍待报销的
    const recent = monthTx.slice(0, 6);
    const recentIds = new Set(recent.map((t) => t.id));
    const shown = recent.concat(txs.filter((t) => isReimb(t) && !recentIds.has(t.id)));
    const cats = window.Aether.NLP.CATEGORIES;
    listEl.innerHTML = shown.map((t) => {
      const cat = cats[t.category] || { icon: '✨', name: '' };
      const isIn = t.type === 'income';
      return `
      <div class="expense-row">
        <div style="min-width:0">
          <span title="${escapeHtml(cat.name || '')}">${cat.icon}</span>
          <strong style="font-size:13px">${escapeHtml(t.title)}</strong>
          ${isReimb(t) ? `<button type="button" data-settle-exp="${escapeHtml(t.id)}" title="点一下标记为已报销" style="cursor:pointer;background:none;font-size:10.5px;color:var(--accent-cyan);margin-left:5px;border:1px solid var(--border-accent);padding:1px 5px;border-radius:999px">待报销 ✓?</button>` : ''}
          <span style="font-size:11px;color:var(--text-muted);margin-left:4px">${escapeHtml(String(t.date).slice(5))}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-family:var(--font-mono);font-weight:700;color:${isIn ? 'var(--accent-emerald)' : 'var(--accent-amber)'}">${isIn ? '+' : ''}${money(t.amount)}</span>
          <button class="btn" style="padding:2px 6px;font-size:11px" data-del-exp="${escapeHtml(t.id)}" title="删除这笔">✕</button>
        </div>
      </div>`;
    }).join('') || '<div style="font-size:12px;color:var(--text-muted);padding:6px">本月还没有记账。在上面输入一句话回车即可，例如「午饭 8.5」。</div>';

    listEl.querySelectorAll('[data-settle-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const S2 = ledgerStore();
        const tx = S2 && S2.state.transactions.find((t) => t.id === btn.dataset.settleExp);
        if (tx) {
          tx.tags = (tx.tags || []).filter((g) => g !== REIMB_TAG);
          S2.emit({ type: 'update' });
        }
        renderLedger();
        showToast('✓ 已标记为报销完成');
      });
    });
    listEl.querySelectorAll('[data-del-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const S2 = ledgerStore();
        if (S2) S2.deleteTransaction(btn.dataset.delExp);
        renderLedger();
        showToast('已删除这笔');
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
      { name: '💰 我的记账本 · 星轨账本', desc: '预算、图表、明细与月度小票', url: './ledger/', tag: '记账' },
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
    'nexus_lab_repos_v1',
    'aether_ledger_cosmos_v1'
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
    showToast('✓ 已下载备份文件（含记账本、待办、链接、文献标记与便签）');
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

    // 一句话记账：用记账本自己的解析器，直接写进记账本
    document.getElementById('quick-expense-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const S = ledgerStore();
      if (!S) { showToast('记账本没有加载出来，刷新页面再试'); return; }
      const raw = document.getElementById('exp-item').value.trim();
      const parsed = window.Aether.NLP.parseNaturalInput(raw);
      if (!parsed.valid) { showToast('没认出金额：在后面加上数字，例如「午饭 8.5」'); return; }
      const tags = (parsed.tags || []).slice();
      if (document.getElementById('exp-reimb').checked && !tags.includes(REIMB_TAG)) tags.push(REIMB_TAG);
      S.addTransaction({
        type: parsed.type,
        amount: parsed.amount,
        category: parsed.category,
        account: parsed.account,
        mood: parsed.mood,
        date: parsed.date,
        title: parsed.title,
        tags
      });
      const cat = window.Aether.NLP.CATEGORIES[parsed.category] || { name: '' };
      document.getElementById('exp-item').value = '';
      document.getElementById('exp-reimb').checked = false;
      renderLedger();
      showToast(`✓ 已记入记账本：${parsed.type === 'income' ? '收入' : '支出'} · ${cat.name} · ${LEDGER_CUR}${parsed.amount.toFixed(2)}`);
    });

    document.getElementById('ledger-clear-demo-btn').addEventListener('click', () => {
      if (!window.confirm('清空记账本里的全部演示数据，变成空白账本？')) return;
      const S = ledgerStore();
      if (S) S.clearToEmpty();
      renderLedger();
      showToast('✓ 已清空，可以开始记真实的账了');
    });

    // 记账本页面（另一个标签页）里记了账，这里的卡片跟着刷新
    window.addEventListener('storage', (e) => {
      if (e.key === LEDGER_KEY) renderLedger();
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
