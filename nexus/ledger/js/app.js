/**
 * Aether Ledger - Main Cockpit Orchestrator & Holographic UI Controller
 */
(function (global) {
  const Aether = (global.Aether = global.Aether || {});

  class AetherApp {
    constructor() {
      this.activeView = 'observatory';
      this.nlpOverrides = {};

      // Manual Keypad State
      this.manualType = 'expense';
      this.manualCategory = 'dining';
      this.keypadExprStr = '';
    }

    init() {
      const { settings } = Aether.Store.state;
      document.documentElement.setAttribute('data-theme', settings.theme || 'aurora');
      Aether.Sound.enabled = settings.sound !== false;

      this.cacheDOM();
      this.populateStaticSelects();
      this.bindNavigation();
      this.bindQuantumConsole();
      this.bindManualKeypad();
      this.bindModals();
      this.bindLedgerFilters();
      this.bindTimeMachineSliders();

      // Mount Visual Engines
      Aether.Cosmos.mount(this.dom.cosmosCanvas, this.dom.cosmosTooltip, {
        onSelectTransaction: (tx) => {
          this.switchView('ledger');
          this.dom.filterSearch.value = tx.title;
          this.renderLedgerTable();
          this.toast(`🪐 已定位星轨账单：「${tx.title}」`);
        }
      });

      Aether.Charts.EnergyRiver.mount(this.dom.sankeyCanvas);
      Aether.Charts.ChronoWave.mount(this.dom.chronoWaveCanvas);
      Aether.Charts.TimeMachine.mount(this.dom.timeMachineCanvas);

      // Subscribe to Reactive Store
      Aether.Store.subscribe((state, meta) => {
        this.renderAll(meta);
      });

      // Initial Full Render
      this.syncHeaderControls();
      this.renderNLPPreview();
      this.renderManualCategoryPicker();
      this.renderAll({ type: 'init' });

      window.addEventListener('resize', () => {
        this.refreshVisibleCharts();
      });
    }

    cacheDOM() {
      const $ = (id) => document.getElementById(id);
      this.dom = {
        brandShieldBadge: $('brandShieldBadge'),
        btnPrintReceipt: $('btnPrintReceipt'),
        btnToggleSound: $('btnToggleSound'),
        btnOpenDataModal: $('btnOpenDataModal'),

        nlpInput: $('nlpInput'),
        nlpPreviewPills: $('nlpPreviewPills'),
        btnToggleKeypad: $('btnToggleKeypad'),
        btnLaunchTx: $('btnLaunchTx'),
        manualDrawer: $('manualDrawer'),

        segExpense: $('segExpense'),
        segIncome: $('segIncome'),
        manualCatGrid: $('manualCatGrid'),
        manualTitleInput: $('manualTitleInput'),
        manualAccountSelect: $('manualAccountSelect'),
        manualMoodSelect: $('manualMoodSelect'),
        manualDateInput: $('manualDateInput'),
        keypadExpr: $('keypadExpr'),
        keypadVal: $('keypadVal'),
        keypadGrid: $('keypadGrid'),

        kpiStrip: $('kpiStrip'),
        cosmosCanvas: $('cosmosCanvas'),
        cosmosTooltip: $('cosmosTooltip'),
        btnZoomIn: $('btnZoomIn'),
        btnZoomOut: $('btnZoomOut'),
        btnResetCam: $('btnResetCam'),
        cosmosCategoryPills: $('cosmosCategoryPills'),
        recentTxList: $('recentTxList'),
        btnJumpAllLedger: $('btnJumpAllLedger'),
        shieldList: $('shieldList'),
        btnQuickEditBudget: $('btnQuickEditBudget'),
        vaultsGrid: $('vaultsGrid'),

        sankeyCanvas: $('sankeyCanvas'),
        chronoWaveCanvas: $('chronoWaveCanvas'),
        heatmapGrid: $('heatmapGrid'),
        moodSpectrumBox: $('moodSpectrumBox'),

        simCutImpulse: $('simCutImpulse'),
        simExtraSave: $('simExtraSave'),
        simYield: $('simYield'),
        simCutVal: $('simCutVal'),
        simExtraVal: $('simExtraVal'),
        simYieldVal: $('simYieldVal'),
        simDeltaBanner: $('simDeltaBanner'),
        timeMachineCanvas: $('timeMachineCanvas'),
        goalsGrid: $('goalsGrid'),
        btnOpenNewGoalModal: $('btnOpenNewGoalModal'),

        filterSearch: $('filterSearch'),
        filterType: $('filterType'),
        filterCategory: $('filterCategory'),
        filterAccount: $('filterAccount'),
        filterMood: $('filterMood'),
        ledgerSummaryText: $('ledgerSummaryText'),
        ledgerTableBody: $('ledgerTableBody'),
        btnExportCSV: $('btnExportCSV'),
        btnExportJSON: $('btnExportJSON'),

        receiptModal: $('receiptModal'),
        receiptSlotContainer: $('receiptSlotContainer'),
        btnCloseReceiptModal: $('btnCloseReceiptModal'),
        btnDownloadReceiptPNG: $('btnDownloadReceiptPNG'),

        dataModal: $('dataModal'),
        btnCloseDataModal: $('btnCloseDataModal'),
        inputMonthlyBudget: $('inputMonthlyBudget'),
        btnSaveBudget: $('btnSaveBudget'),
        fileImportJSON: $('fileImportJSON'),
        btnClearEmpty: $('btnClearEmpty'),
        btnResetDemo: $('btnResetDemo'),

        goalModal: $('goalModal'),
        btnCloseGoalModal: $('btnCloseGoalModal'),
        goalTitleInput: $('goalTitleInput'),
        goalIconInput: $('goalIconInput'),
        goalDeadlineInput: $('goalDeadlineInput'),
        goalTargetInput: $('goalTargetInput'),
        goalSavedInput: $('goalSavedInput'),
        btnCreateGoal: $('btnCreateGoal'),

        toastStack: $('toastStack')
      };
    }

    populateStaticSelects() {
      const { accounts } = Aether.Store.state;
      const { CATEGORIES, MOODS, formatLocalISO } = Aether.NLP;

      this.dom.manualDateInput.value = formatLocalISO(new Date());

      this.dom.manualAccountSelect.innerHTML = accounts
        .map((a) => `<option value="${a.id}">${a.icon} ${a.name}</option>`)
        .join('');

      this.dom.manualMoodSelect.innerHTML = Object.values(MOODS)
        .map((m) => `<option value="${m.id}">${m.icon} ${m.name}</option>`)
        .join('');

      this.dom.filterCategory.innerHTML =
        `<option value="all">全部分类星系</option>` +
        Object.values(CATEGORIES)
          .map((c) => `<option value="${c.id}">${c.icon} ${c.name}</option>`)
          .join('');

      this.dom.filterAccount.innerHTML =
        `<option value="all">全部金库账户</option>` +
        accounts.map((a) => `<option value="${a.id}">${a.icon} ${a.name}</option>`).join('');

      this.dom.filterMood.innerHTML =
        `<option value="all">全部消费情绪</option>` +
        Object.values(MOODS)
          .map((m) => `<option value="${m.id}">${m.icon} ${m.name}</option>`)
          .join('');
    }

    bindNavigation() {
      document.querySelectorAll('.mode-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          Aether.Sound.click();
          this.switchView(btn.dataset.view);
        });
      });

      document.querySelectorAll('.theme-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const theme = btn.dataset.theme;
          document.documentElement.setAttribute('data-theme', theme);
          Aether.Sound.switchTheme();
          Aether.Store.setTheme(theme);
          this.syncHeaderControls();
          this.refreshVisibleCharts();
        });
      });

      this.dom.btnToggleSound.addEventListener('click', () => {
        const next = !Aether.Store.state.settings.sound;
        Aether.Sound.setEnabled(next);
        Aether.Store.setSound(next);
        this.syncHeaderControls();
        this.toast(next ? '🔊 星轨晶体音效已开启' : '🔇 音效已静音');
      });

      this.dom.btnJumpAllLedger.addEventListener('click', () => {
        Aether.Sound.click();
        this.switchView('ledger');
      });

      this.dom.btnZoomIn.addEventListener('click', () => Aether.Cosmos.adjustZoom(0.16));
      this.dom.btnZoomOut.addEventListener('click', () => Aether.Cosmos.adjustZoom(-0.16));
      this.dom.btnResetCam.addEventListener('click', () => {
        Aether.Cosmos.resetCamera();
        this.renderCosmosFilterPills();
      });

      // Global Ctrl+K / Cmd+K shortcut to focus Smart NLP Entry
      window.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          this.dom.nlpInput.focus();
          this.dom.nlpInput.select();
        }
      });
    }

    switchView(viewName) {
      this.activeView = viewName;
      document.querySelectorAll('.mode-tab').forEach((b) => {
        b.classList.toggle('active', b.dataset.view === viewName);
      });
      document.querySelectorAll('.view-section').forEach((sec) => {
        sec.classList.toggle('active', sec.id === `view-${viewName}`);
      });

      Aether.Charts.EnergyRiver.setActive(viewName === 'analytics');
      requestAnimationFrame(() => this.refreshVisibleCharts());
    }

    refreshVisibleCharts() {
      if (this.activeView === 'observatory') {
        Aether.Cosmos.resize();
      } else if (this.activeView === 'analytics') {
        Aether.Charts.EnergyRiver.draw();
        Aether.Charts.ChronoWave.draw();
      } else if (this.activeView === 'timemachine') {
        this.updateTimeMachine();
      }
    }

    syncHeaderControls() {
      const { theme, sound } = Aether.Store.state.settings;
      document.querySelectorAll('.theme-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.theme === theme);
      });
      this.dom.btnToggleSound.textContent = sound ? '🔊 星音开启' : '🔇 星音静音';
    }

    // ========================================================================
    // QUANTUM NATURAL LANGUAGE SMART ENTRY
    // ========================================================================
    bindQuantumConsole() {
      this.dom.nlpInput.addEventListener('input', () => {
        this.renderNLPPreview();
      });

      this.dom.nlpInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitFromNLP();
        }
      });

      this.dom.btnLaunchTx.addEventListener('click', () => {
        this.submitFromNLP();
      });

      // Quick one-click experience chips
      document.querySelectorAll('.quick-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          this.nlpOverrides = {};
          this.dom.nlpInput.value = chip.dataset.sample;
          this.renderNLPPreview();
          this.submitFromNLP();
        });
      });

      this.dom.btnToggleKeypad.addEventListener('click', () => {
        Aether.Sound.click();
        const isOpen = this.dom.manualDrawer.classList.toggle('open');
        this.dom.btnToggleKeypad.classList.toggle('active', isOpen);
      });
    }

    renderNLPPreview() {
      const raw = this.dom.nlpInput.value;
      const parsed = Aether.NLP.parseNaturalInput(raw, this.nlpOverrides);

      if (!raw.trim()) {
        this.dom.nlpPreviewPills.innerHTML = `
          <span class="nlp-pill">🤖 实时语义引擎待命：自动提取 <strong>金额 · 分类 · 账户 · 日期 · 消费情绪</strong>（点击识别标签还可手动切换）</span>
        `;
        return;
      }

      const cat = Aether.NLP.CATEGORIES[parsed.category] || Aether.NLP.CATEGORIES.dining;
      const mood = Aether.NLP.MOODS[parsed.mood] || Aether.NLP.MOODS.essential;
      const acc = Aether.Store.state.accounts.find((a) => a.id === parsed.account) || Aether.Store.state.accounts[0];

      const typePillClass = parsed.type === 'income' ? 'pill-income' : 'pill-expense';
      const typeLabel = parsed.type === 'income' ? '📈 收入能量' : '📉 支出消耗';
      const amtText = parsed.valid ? `¥${parsed.amount.toFixed(2)}` : '⚠️ 待输入金额';

      this.dom.nlpPreviewPills.innerHTML = `
        <button type="button" class="nlp-pill clickable ${typePillClass}" data-cycle="type" title="点击切换收支类型">${typeLabel}</button>
        <span class="nlp-pill mono" style="font-weight:800">${amtText}</span>
        <button type="button" class="nlp-pill clickable" data-cycle="category" title="点击切换分类">${cat.icon} ${cat.name}</button>
        <button type="button" class="nlp-pill clickable" data-cycle="account" title="点击切换账户">${acc.icon} ${acc.name}</button>
        <button type="button" class="nlp-pill clickable" data-cycle="mood" title="点击切换消费情绪">${mood.icon} ${mood.name}</button>
        <span class="nlp-pill">📅 ${parsed.dateLabel} (${parsed.date.slice(5)})</span>
        <span class="nlp-pill">📝 ${this.escapeHTML(parsed.title)}</span>
      `;

      this.dom.nlpPreviewPills.querySelectorAll('[data-cycle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          Aether.Sound.click();
          const field = btn.dataset.cycle;
          if (field === 'type') {
            this.nlpOverrides.type = parsed.type === 'expense' ? 'income' : 'expense';
            delete this.nlpOverrides.category;
          } else if (field === 'category') {
            const matching = Object.values(Aether.NLP.CATEGORIES).filter((c) => c.type === parsed.type);
            const idx = matching.findIndex((c) => c.id === parsed.category);
            this.nlpOverrides.category = matching[(idx + 1) % matching.length].id;
          } else if (field === 'account') {
            const accs = Aether.Store.state.accounts;
            const idx = accs.findIndex((a) => a.id === parsed.account);
            this.nlpOverrides.account = accs[(idx + 1) % accs.length].id;
          } else if (field === 'mood') {
            const moods = Object.values(Aether.NLP.MOODS);
            const idx = moods.findIndex((m) => m.id === parsed.mood);
            this.nlpOverrides.mood = moods[(idx + 1) % moods.length].id;
          }
          this.renderNLPPreview();
        });
      });
    }

    submitFromNLP() {
      const raw = this.dom.nlpInput.value.trim();
      if (!raw) {
        this.dom.nlpInput.focus();
        this.toast('✨ 请先输入一句账单描述，例如「瑞幸拿铁 16.5」');
        return;
      }

      const parsed = Aether.NLP.parseNaturalInput(raw, this.nlpOverrides);
      if (!parsed.valid || parsed.amount <= 0) {
        this.toast('⚠️ 未检测到有效金额，请在句中加上数字（如 38.5）');
        return;
      }

      const tx = Aether.Store.addTransaction({
        type: parsed.type,
        amount: parsed.amount,
        category: parsed.category,
        account: parsed.account,
        mood: parsed.mood,
        date: parsed.date,
        title: parsed.title,
        tags: parsed.tags
      });

      this.afterTransactionAdded(tx);
      this.dom.nlpInput.value = '';
      this.nlpOverrides = {};
      this.renderNLPPreview();
    }

    // ========================================================================
    // HOLOGRAPHIC MANUAL KEYPAD & CALCULATOR
    // ========================================================================
    bindManualKeypad() {
      this.dom.segExpense.addEventListener('click', () => {
        Aether.Sound.click();
        this.manualType = 'expense';
        this.manualCategory = 'dining';
        this.dom.segExpense.className = 'seg-btn active-expense';
        this.dom.segIncome.className = 'seg-btn';
        this.renderManualCategoryPicker();
      });

      this.dom.segIncome.addEventListener('click', () => {
        Aether.Sound.click();
        this.manualType = 'income';
        this.manualCategory = 'salary';
        this.dom.segIncome.className = 'seg-btn active-income';
        this.dom.segExpense.className = 'seg-btn';
        this.renderManualCategoryPicker();
      });

      this.dom.keypadGrid.querySelectorAll('.key-btn').forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.key;
          Aether.Sound.keyTap(idx);
          this.handleKeypadKey(key);
        });
      });
    }

    renderManualCategoryPicker() {
      const cats = Object.values(Aether.NLP.CATEGORIES).filter((c) => c.type === this.manualType);
      this.dom.manualCatGrid.innerHTML = cats
        .map(
          (c) => `
          <button type="button" class="cat-pick-btn ${c.id === this.manualCategory ? 'selected' : ''}" data-cat="${c.id}">
            <span>${c.icon}</span>
            <span>${c.name}</span>
          </button>
        `
        )
        .join('');

      this.dom.manualCatGrid.querySelectorAll('.cat-pick-btn').forEach((b) => {
        b.addEventListener('click', () => {
          Aether.Sound.click();
          this.manualCategory = b.dataset.cat;
          this.renderManualCategoryPicker();
        });
      });
    }

    evaluateKeypadExpr(expr) {
      if (!expr) return 0;
      const sanitized = expr.replace(/[^0-9.+\-]/g, '');
      const parts = sanitized.match(/[+-]?\d+(?:\.\d+)?/g);
      if (!parts) return 0;
      const sum = parts.reduce((acc, token) => acc + parseFloat(token), 0);
      return Math.max(0, Math.round(sum * 100) / 100);
    }

    handleKeypadKey(key) {
      if (key === 'C') {
        this.keypadExprStr = '';
      } else if (key === 'BACK') {
        this.keypadExprStr = this.keypadExprStr.slice(0, -1);
      } else if (key === 'OK') {
        const val = this.evaluateKeypadExpr(this.keypadExprStr);
        if (val <= 0) {
          this.toast('⚠️ 请在拨盘输入大于 0 的金额');
          return;
        }
        const cat = Aether.NLP.CATEGORIES[this.manualCategory];
        const title = this.dom.manualTitleInput.value.trim() || cat.name;
        const tx = Aether.Store.addTransaction({
          type: this.manualType,
          amount: val,
          category: this.manualCategory,
          account: this.dom.manualAccountSelect.value,
          mood: this.dom.manualMoodSelect.value,
          date: this.dom.manualDateInput.value || Aether.NLP.formatLocalISO(new Date()),
          title,
          tags: ['全息拨盘']
        });
        this.keypadExprStr = '';
        this.dom.manualTitleInput.value = '';
        this.afterTransactionAdded(tx);
      } else {
        // Prevent double operators
        if (['+', '-', '.'].includes(key) && ['+', '-', '.'].includes(this.keypadExprStr.slice(-1))) {
          this.keypadExprStr = this.keypadExprStr.slice(0, -1) + key;
        } else if (this.keypadExprStr.length < 18) {
          this.keypadExprStr += key;
        }
      }

      const evaluated = this.evaluateKeypadExpr(this.keypadExprStr);
      this.dom.keypadExpr.textContent = this.keypadExprStr || '0';
      this.dom.keypadVal.textContent = `¥${evaluated.toFixed(2)}`;
    }

    afterTransactionAdded(tx) {
      if (tx.type === 'income') {
        Aether.Sound.addIncome();
      } else {
        Aether.Sound.addExpense();
      }

      if (this.activeView !== 'observatory') {
        // Still sync cosmos in background; if on observatory, launch blazing meteor!
        Aether.Cosmos.syncTransactions(Aether.Store.state.transactions);
      } else {
        Aether.Cosmos.launchMeteor(tx);
      }

      const cat = Aether.NLP.CATEGORIES[tx.category] || { icon: '✨' };
      const sign = tx.type === 'income' ? '+' : '-';
      this.toast(`${cat.icon} 已发射入轨：${tx.title} (${sign}¥${tx.amount.toFixed(2)})`);
    }

    // ========================================================================
    // RENDER ALL VIEWS
    // ========================================================================
    renderAll(meta = {}) {
      const tel = Aether.Store.getTelemetry();

      // Update Header Shield Pill
      this.dom.brandShieldBadge.textContent = `护盾 ${tel.shieldIntegrity}%`;

      // Sync Cosmos Stars (unless launchMeteor already handled it)
      if (meta.type !== 'add_transaction') {
        Aether.Cosmos.syncTransactions(Aether.Store.state.transactions);
      }

      this.renderKPIStrip(tel);
      this.renderCosmosFilterPills();
      this.renderRecentStream();
      this.renderBudgetShields(tel);
      this.renderPrismVaults(tel);
      this.renderHeatmap();
      this.renderMoodSpectrum(tel);
      this.updateTimeMachine();
      this.renderGoals();
      this.renderLedgerTable();
      this.refreshVisibleCharts();
    }

    renderKPIStrip(tel) {
      const shieldColor =
        tel.shieldIntegrity >= 25 ? 'var(--emerald)' : tel.shieldIntegrity >= 10 ? 'var(--amber)' : 'var(--rose)';

      this.dom.kpiStrip.innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label"><span>🌌 星际总净资产 (Net Worth)</span><span>4大金库合计</span></div>
          <div class="kpi-value num">¥${tel.netWorth.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</div>
          <div class="kpi-foot">
            <span>近30日净现金流</span>
            <strong class="num" style="color:${tel.netCashflow30d >= 0 ? 'var(--emerald)' : 'var(--rose)'}">
              ${tel.netCashflow30d >= 0 ? '+' : ''}¥${tel.netCashflow30d.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
            </strong>
          </div>
          <div class="kpi-bar"><i style="width:100%;background:linear-gradient(90deg,var(--cyan),var(--violet))"></i></div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label"><span>💎 近30日聚能流入 (Income)</span><span>储蓄率 ${tel.savingsRate}%</span></div>
          <div class="kpi-value num" style="color:var(--emerald)">+¥${tel.totalIncome30d.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</div>
          <div class="kpi-foot">
            <span>本月已入账</span>
            <span class="num">+¥${tel.monthIncome.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="kpi-bar"><i style="width:${Math.min(100, Math.max(12, tel.savingsRate))}%;background:var(--emerald)"></i></div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label"><span>🔥 近30日轨道消耗 (Expense)</span><span>共 ${Aether.Store.state.transactions.filter((t) => t.type === 'expense').length} 笔</span></div>
          <div class="kpi-value num">-¥${tel.totalExpense30d.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</div>
          <div class="kpi-foot">
            <span>日均能量消耗</span>
            <span class="num">¥${(tel.totalExpense30d / 30).toFixed(1)} / 日</span>
          </div>
          <div class="kpi-bar"><i style="width:${Math.min(100, Math.round(tel.budgetUsedRatio * 100))}%;background:var(--cyan)"></i></div>
        </div>

        <div class="kpi-card" id="kpiBudgetCard" style="cursor:pointer" title="点击调整月度预算护盾上限">
          <div class="kpi-label"><span>🛡️ 星核预算护盾完整度</span><span>上限 ¥${tel.budget.toLocaleString('zh-CN')}</span></div>
          <div class="kpi-value num" style="color:${shieldColor}">${tel.shieldIntegrity}%</div>
          <div class="kpi-foot">
            <span>${tel.budgetRemaining >= 0 ? '剩余可用额度' : '⚠️ 已超支预警'}</span>
            <strong class="num">¥${Math.abs(tel.budgetRemaining).toLocaleString('zh-CN', { minimumFractionDigits: 0 })}</strong>
          </div>
          <div class="kpi-bar"><i style="width:${tel.shieldIntegrity}%;background:${shieldColor}"></i></div>
        </div>
      `;

      const budgetCard = document.getElementById('kpiBudgetCard');
      if (budgetCard) {
        budgetCard.addEventListener('click', () => this.openDataModal());
      }
    }

    renderCosmosFilterPills() {
      const usedCats = new Set(Aether.Store.state.transactions.map((t) => t.category));
      const cats = Object.values(Aether.NLP.CATEGORIES).filter((c) => usedCats.has(c.id));
      const activeCat = Aether.Cosmos.filterCategory;

      this.dom.cosmosCategoryPills.innerHTML =
        `<button class="orbit-filter-pill ${!activeCat ? 'active' : ''}" data-cat="">✦ 全部星轨</button>` +
        cats
          .map(
            (c) => `
            <button class="orbit-filter-pill ${activeCat === c.id ? 'active' : ''}" data-cat="${c.id}">
              <span style="color:${c.color}">●</span> ${c.icon} ${c.name}
            </button>
          `
          )
          .join('');

      this.dom.cosmosCategoryPills.querySelectorAll('.orbit-filter-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          Aether.Sound.click();
          const cid = btn.dataset.cat || null;
          Aether.Cosmos.filterCategory = Aether.Cosmos.filterCategory === cid ? null : cid;
          this.renderCosmosFilterPills();
        });
      });
    }

    renderRecentStream() {
      const recent = Aether.Store.state.transactions.slice(0, 8);
      if (!recent.length) {
        this.dom.recentTxList.innerHTML = `<div class="panel-sub" style="padding:28px;text-align:center">星轨暂无记录，在上方输入第一笔账单点亮宇宙吧 ✨</div>`;
        return;
      }

      this.dom.recentTxList.innerHTML = recent
        .map((tx) => {
          const cat = Aether.NLP.CATEGORIES[tx.category] || Aether.NLP.CATEGORIES.dining;
          const mood = Aether.NLP.MOODS[tx.mood] || Aether.NLP.MOODS.essential;
          const sign = tx.type === 'income' ? '+' : '-';
          return `
            <div class="tx-item" data-txid="${tx.id}">
              <div class="tx-left">
                <div class="tx-cat-orb" style="background:${cat.color}22;border:1px solid ${cat.color}55">${cat.icon}</div>
                <div class="tx-info">
                  <div class="tx-title">${this.escapeHTML(tx.title)}</div>
                  <div class="tx-sub">
                    <span class="mono">${tx.date.slice(5)} ${tx.time || ''}</span>
                    <span>· ${mood.icon} ${mood.name}</span>
                    ${tx.tags.map((tg) => `<span class="tx-tag">#${this.escapeHTML(tg)}</span>`).join('')}
                  </div>
                </div>
              </div>
              <div class="tx-right">
                <span class="tx-amount num ${tx.type}">${sign}¥${Number(tx.amount).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</span>
                <button class="tx-del-btn" data-del="${tx.id}" title="移除该笔记录">✕</button>
              </div>
            </div>
          `;
        })
        .join('');

      this.dom.recentTxList.querySelectorAll('.tx-item').forEach((row) => {
        row.addEventListener('pointerenter', () => {
          Aether.Cosmos.setExternalHighlight(row.dataset.txid);
        });
        row.addEventListener('pointerleave', () => {
          Aether.Cosmos.setExternalHighlight(null);
        });
      });

      this.dom.recentTxList.querySelectorAll('[data-del]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          Aether.Sound.click();
          Aether.Cosmos.setExternalHighlight(null);
          Aether.Store.deleteTransaction(btn.dataset.del);
          this.toast('🗑️ 已从星轨移除该笔记录');
        });
      });
    }

    renderBudgetShields(tel) {
      const expenseCats = ['dining', 'housing', 'shopping', 'entertainment', 'growth', 'travel'];
      this.dom.shieldList.innerHTML = expenseCats
        .map((cid) => {
          const cat = Aether.NLP.CATEGORIES[cid];
          const spent = tel.categoryTotals[cid] || 0;
          const limit = tel.categoryBudgets[cid] || 1500;
          const pct = Math.min(100, Math.round((spent / limit) * 100));
          const barColor = pct >= 90 ? 'var(--rose)' : pct >= 70 ? 'var(--amber)' : cat.color;

          return `
            <div class="shield-item">
              <div class="shield-row">
                <span>${cat.icon} ${cat.name}</span>
                <span class="mono">¥${spent.toFixed(0)} / ¥${limit}</span>
              </div>
              <div class="shield-track">
                <div class="shield-fill" style="width:${pct}%;background:${barColor}"></div>
              </div>
            </div>
          `;
        })
        .join('');
    }

    renderPrismVaults(tel) {
      const { accounts } = Aether.Store.state;
      this.dom.vaultsGrid.innerHTML = accounts
        .map((acc) => {
          const bal = tel.accountBalances[acc.id] || 0;
          return `
            <div class="vault-card" data-acc="${acc.id}" style="background:${acc.gradient}">
              <div class="vault-card-top">
                <div class="vault-chip"></div>
                <span style="font-size:20px">${acc.icon}</span>
              </div>
              <div class="vault-balance num">${bal < 0 ? '-' : ''}¥${Math.abs(bal).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</div>
              <div class="vault-name">${acc.name}</div>
              <div class="vault-sub mono">${acc.subtitle}</div>
            </div>
          `;
        })
        .join('');

      // 3D Tilt & Holographic Foil Tracking
      this.dom.vaultsGrid.querySelectorAll('.vault-card').forEach((card) => {
        card.addEventListener('pointermove', (e) => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          const ry = (px - 0.5) * 18;
          const rx = (0.5 - py) * 16;
          card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
          card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
          card.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
          card.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
        });

        card.addEventListener('pointerleave', () => {
          card.style.setProperty('--rx', '0deg');
          card.style.setProperty('--ry', '0deg');
        });

        card.addEventListener('click', () => {
          Aether.Sound.click();
          const accId = card.dataset.acc;
          this.switchView('ledger');
          this.dom.filterAccount.value = accId;
          this.renderLedgerTable();
          const accObj = accounts.find((a) => a.id === accId);
          this.toast(`💳 已切入「${accObj.name}」专属流水视图`);
        });
      });
    }

    // ========================================================================
    // ANALYTICS: HEATMAP & EMOTIONAL SPECTRUM
    // ========================================================================
    renderHeatmap() {
      const txs = Aether.Store.state.transactions;
      const daySpend = {};
      txs.forEach((t) => {
        if (t.type === 'expense') {
          daySpend[t.date] = (daySpend[t.date] || 0) + Number(t.amount);
        }
      });

      const cells = [];
      let maxVal = 200;
      for (let i = 27; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const iso = Aether.NLP.formatLocalISO(d);
        const amt = daySpend[iso] || 0;
        if (amt > maxVal) maxVal = amt;
        cells.push({ iso, day: `${d.getMonth() + 1}/${d.getDate()}`, amt });
      }

      const isLight = Aether.Store.state.settings.theme === 'cryo';
      this.dom.heatmapGrid.innerHTML = cells
        .map((c) => {
          const intensity = c.amt > 0 ? Math.min(0.85, 0.14 + (c.amt / maxVal) * 0.72) : 0;
          const bg =
            c.amt === 0
              ? 'var(--bg-surface-soft)'
              : isLight
              ? `rgba(37, 99, 235, ${intensity * 0.45})`
              : `rgba(0, 240, 255, ${intensity * 0.42})`;
          return `
            <div class="heat-cell" style="background:${bg}" title="${c.iso} 消费 ¥${c.amt.toFixed(2)}">
              <span class="heat-day mono">${c.day}</span>
              <span class="heat-amt">${c.amt > 0 ? '¥' + Math.round(c.amt) : '·'}</span>
            </div>
          `;
        })
        .join('');
    }

    renderMoodSpectrum(tel) {
      const totalExp = Math.max(1, tel.totalExpense30d);
      const moods = Object.values(Aether.NLP.MOODS);

      const impulsePct = Math.round(((tel.moodTotals.impulse || 0) / totalExp) * 100);
      const positivePct = Math.round(
        (((tel.moodTotals.joy || 0) + (tel.moodTotals.growth || 0)) / totalExp) * 100
      );

      let diagnosisHTML = '';
      if (tel.totalExpense30d === 0) {
        diagnosisHTML = `✨ 记录几笔带有情绪标签的账单后，这里将生成你的专属<strong>消费心理能量诊断</strong>。`;
      } else if (impulsePct >= 25) {
        diagnosisHTML = `⚠️ <strong>多巴胺过载预警：</strong>近期「冲动剁手 🔥」占比达 <strong>${impulsePct}%</strong>（¥${(tel.moodTotals.impulse || 0).toFixed(0)}）。建议开启「72小时冷静期法则」，把这部分能量导入心愿储蓄舱！`;
      } else {
        diagnosisHTML = `🌟 <strong>高维情绪价值认证：</strong>你的「快乐投资 + 长期主义」合计占比 <strong>${positivePct}%</strong>，而「冲动剁手」仅占 <strong>${impulsePct}%</strong> —— 你的每一分钱都在为真正的热爱与未来投票！`;
      }

      this.dom.moodSpectrumBox.innerHTML = `
        <div class="mood-bars">
          ${moods
            .map((m) => {
              const val = tel.moodTotals[m.id] || 0;
              const pct = tel.totalExpense30d > 0 ? Math.round((val / totalExp) * 100) : 0;
              return `
                <div>
                  <div class="mood-row-head">
                    <span><strong>${m.icon} ${m.name}</strong> <small style="color:var(--text-muted)">${m.desc}</small></span>
                    <span class="mono">¥${val.toFixed(0)} (${pct}%)</span>
                  </div>
                  <div class="mood-track">
                    <div class="mood-fill" style="width:${pct}%;background:${m.color}"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
        <div class="mood-diagnosis">${diagnosisHTML}</div>
      `;
    }

    // ========================================================================
    // PARALLEL UNIVERSE TIME MACHINE & WISH CAPSULES
    // ========================================================================
    bindTimeMachineSliders() {
      ['simCutImpulse', 'simExtraSave', 'simYield'].forEach((id) => {
        this.dom[id].addEventListener('input', () => this.updateTimeMachine());
      });
    }

    updateTimeMachine() {
      const cutImpulsePct = Number(this.dom.simCutImpulse.value);
      const extraMonthly = Number(this.dom.simExtraSave.value);
      const annualYield = Number(this.dom.simYield.value);

      this.dom.simCutVal.textContent = `${cutImpulsePct}%`;
      this.dom.simExtraVal.textContent = `¥${extraMonthly.toLocaleString('zh-CN')}`;
      this.dom.simYieldVal.textContent = `${annualYield.toFixed(1)}%`;

      const res = Aether.Charts.TimeMachine.draw({
        cutImpulsePct,
        extraMonthly,
        annualYield
      });

      if (res) {
        this.dom.simDeltaBanner.innerHTML = `
          <div style="font-size:12px;color:var(--text-secondary)">
            🚀 每月多留存 <strong>¥${res.rescuedMonthly.toLocaleString('zh-CN')}</strong> · 10 年后觉醒世界线多出自由基金：
          </div>
          <div class="sim-delta-val num">+¥${res.delta10y.toLocaleString('zh-CN')}</div>
          <div style="font-size:11.5px;color:var(--text-secondary)" class="mono">
            10年后总资产：¥${res.awakened10y.toLocaleString('zh-CN')}（对比惯性线 ¥${res.baseline10y.toLocaleString('zh-CN')}）
          </div>
        `;
      }
    }

    renderGoals() {
      const { goals } = Aether.Store.state;
      if (!goals.length) {
        this.dom.goalsGrid.innerHTML = `<div class="panel-sub">暂无星际心愿舱，点击右上角「＋ 新建心愿舱」开启梦想充能吧！</div>`;
        return;
      }

      this.dom.goalsGrid.innerHTML = goals
        .map((g) => {
          const pct = Math.min(100, Math.round((g.saved / Math.max(1, g.target)) * 100));
          return `
            <div class="goal-card">
              <div class="goal-head">
                <span class="goal-icon">${g.icon}</span>
                <span class="goal-pct num" style="color:${g.color}">${pct}%</span>
              </div>
              <div>
                <div style="font-weight:700;font-size:14px">${this.escapeHTML(g.title)}</div>
                <div class="panel-sub mono" style="margin-top:3px">
                  已充能 ¥${g.saved.toLocaleString('zh-CN')} / 目标 ¥${g.target.toLocaleString('zh-CN')} · ${g.deadline}
                </div>
              </div>
              <div class="goal-progress-bar">
                <div class="goal-progress-fill" style="width:${pct}%;background:${g.color}"></div>
              </div>
              <div class="goal-actions">
                <button class="btn-boost" data-boost="${g.id}" data-amt="500">⚡ 注入 +¥500</button>
                <button class="btn-boost" data-boost="${g.id}" data-amt="2000">🚀 跃迁 +¥2000</button>
              </div>
            </div>
          `;
        })
        .join('');

      this.dom.goalsGrid.querySelectorAll('[data-boost]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const amt = Number(btn.dataset.amt);
          const updated = Aether.Store.boostGoal(btn.dataset.boost, amt);
          if (updated) {
            Aether.Sound.goalBoost();
            this.toast(`🌠 已向「${updated.title}」注入 ¥${amt} 引力燃料！`);
          }
        });
      });
    }

    // ========================================================================
    // FULL LEDGER TABLE, SEARCH & EXPORT
    // ========================================================================
    bindLedgerFilters() {
      ['filterSearch', 'filterType', 'filterCategory', 'filterAccount', 'filterMood'].forEach((id) => {
        this.dom[id].addEventListener('input', () => this.renderLedgerTable());
        this.dom[id].addEventListener('change', () => this.renderLedgerTable());
      });

      this.dom.btnExportCSV.addEventListener('click', () => this.exportCSV());
      this.dom.btnExportJSON.addEventListener('click', () => this.exportJSON());
    }

    getFilteredTransactions() {
      const q = this.dom.filterSearch.value.trim().toLowerCase();
      const fType = this.dom.filterType.value;
      const fCat = this.dom.filterCategory.value;
      const fAcc = this.dom.filterAccount.value;
      const fMood = this.dom.filterMood.value;

      return Aether.Store.state.transactions.filter((tx) => {
        if (fType !== 'all' && tx.type !== fType) return false;
        if (fCat !== 'all' && tx.category !== fCat) return false;
        if (fAcc !== 'all' && tx.account !== fAcc) return false;
        if (fMood !== 'all' && tx.mood !== fMood) return false;
        if (q) {
          const hay = `${tx.title} ${(tx.tags || []).join(' ')} ${tx.date}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    renderLedgerTable() {
      const list = this.getFilteredTransactions();
      const sumIn = list.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const sumOut = list.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      this.dom.ledgerSummaryText.textContent = `共 ${list.length} 笔 · 收入 +¥${sumIn.toFixed(2)} · 支出 -¥${sumOut.toFixed(2)}`;

      const accMap = Object.fromEntries(Aether.Store.state.accounts.map((a) => [a.id, a]));

      if (!list.length) {
        this.dom.ledgerTableBody.innerHTML = `
          <tr><td colspan="7" style="text-align:center;padding:36px;color:var(--text-muted)">没有匹配的星轨账单记录</td></tr>
        `;
        return;
      }

      this.dom.ledgerTableBody.innerHTML = list
        .map((tx) => {
          const cat = Aether.NLP.CATEGORIES[tx.category] || Aether.NLP.CATEGORIES.dining;
          const mood = Aether.NLP.MOODS[tx.mood] || Aether.NLP.MOODS.essential;
          const acc = accMap[tx.account] || { icon: '💳', name: tx.account };
          const sign = tx.type === 'income' ? '+' : '-';
          const color = tx.type === 'income' ? 'var(--emerald)' : 'var(--text-primary)';

          return `
            <tr>
              <td class="mono">${tx.date} <span style="color:var(--text-muted)">${tx.time || ''}</span></td>
              <td><span style="color:${cat.color}">${cat.icon} ${cat.name}</span></td>
              <td>
                <strong>${this.escapeHTML(tx.title)}</strong>
                ${(tx.tags || []).map((tg) => `<span class="tx-tag">#${this.escapeHTML(tg)}</span>`).join(' ')}
              </td>
              <td>${acc.icon} ${acc.name}</td>
              <td>${mood.icon} ${mood.name}</td>
              <td class="num" style="text-align:right;font-weight:800;color:${color}">
                ${sign}¥${Number(tx.amount).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
              </td>
              <td style="text-align:center">
                <button class="util-btn" style="padding:4px 8px;font-size:11px;color:var(--rose)" data-table-del="${tx.id}">删除</button>
              </td>
            </tr>
          `;
        })
        .join('');

      this.dom.ledgerTableBody.querySelectorAll('[data-table-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          Aether.Sound.click();
          Aether.Store.deleteTransaction(btn.dataset.tableDel);
          this.toast('🗑️ 已删除该条账单明细');
        });
      });
    }

    exportCSV() {
      const rows = [['日期', '时间', '类型', '分类', '标题', '金额', '账户', '情绪', '标签']];
      Aether.Store.state.transactions.forEach((t) => {
        const cat = Aether.NLP.CATEGORIES[t.category]?.name || t.category;
        const mood = Aether.NLP.MOODS[t.mood]?.name || t.mood;
        rows.push([
          t.date,
          t.time || '',
          t.type === 'income' ? '收入' : '支出',
          cat,
          `"${(t.title || '').replace(/"/g, '""')}"`,
          t.amount.toFixed(2),
          t.account,
          mood,
          (t.tags || []).join('|')
        ]);
      });
      const csvContent = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `星轨账本明细_${Aether.NLP.formatLocalISO(new Date())}.csv`;
      a.click();
      this.toast('📥 CSV 账单表格已导出');
    }

    exportJSON() {
      const blob = new Blob([JSON.stringify(Aether.Store.state, null, 2)], {
        type: 'application/json'
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `aether_ledger_backup_${Aether.NLP.formatLocalISO(new Date())}.json`;
      a.click();
      this.toast('📦 完整星轨数据 JSON 已备份');
    }

    // ========================================================================
    // MODALS (CYBER RECEIPT, DATA SETTINGS, WISH CAPSULE)
    // ========================================================================
    bindModals() {
      // Receipt Modal
      this.dom.btnPrintReceipt.addEventListener('click', () => {
        Aether.Sound.printReceipt();
        this.dom.receiptSlotContainer.innerHTML = Aether.Receipt.buildReceiptHTML();
        this.dom.receiptModal.classList.add('open');
      });
      this.dom.btnCloseReceiptModal.addEventListener('click', () => {
        this.dom.receiptModal.classList.remove('open');
      });
      this.dom.btnDownloadReceiptPNG.addEventListener('click', () => {
        Aether.Sound.click();
        Aether.Receipt.downloadReceiptPNG();
        this.toast('📸 高清账单小票海报已生成下载！');
      });

      // Data & Budget Modal
      this.dom.btnOpenDataModal.addEventListener('click', () => this.openDataModal());
      this.dom.btnQuickEditBudget.addEventListener('click', () => this.openDataModal());
      this.dom.btnCloseDataModal.addEventListener('click', () => {
        this.dom.dataModal.classList.remove('open');
      });

      this.dom.btnSaveBudget.addEventListener('click', () => {
        Aether.Sound.click();
        Aether.Store.updateMonthlyBudget(this.dom.inputMonthlyBudget.value);
        this.dom.dataModal.classList.remove('open');
        this.toast('🛡️ 月度总预算护盾上限已更新');
      });

      this.dom.btnClearEmpty.addEventListener('click', () => {
        Aether.Sound.click();
        Aether.Store.clearToEmpty();
        this.dom.dataModal.classList.remove('open');
        this.toast('🧹 已开启纯净空白账本，开始记录你的专属星系吧！');
      });

      this.dom.btnResetDemo.addEventListener('click', () => {
        Aether.Sound.addIncome();
        Aether.Store.resetDemo();
        this.dom.dataModal.classList.remove('open');
        this.toast('✨ 已恢复预设星际演示账本');
      });

      this.dom.fileImportJSON.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const data = JSON.parse(reader.result);
            Aether.Store.importData(data);
            this.dom.dataModal.classList.remove('open');
            this.toast('✅ 账本备份数据恢复成功！');
          } catch (err) {
            this.toast('❌ JSON 文件解析失败，请检查文件格式');
          }
        };
        reader.readAsText(file);
      });

      // Goal Modal
      this.dom.btnOpenNewGoalModal.addEventListener('click', () => {
        Aether.Sound.click();
        this.dom.goalModal.classList.add('open');
      });
      this.dom.btnCloseGoalModal.addEventListener('click', () => {
        this.dom.goalModal.classList.remove('open');
      });
      this.dom.btnCreateGoal.addEventListener('click', () => {
        const title = this.dom.goalTitleInput.value.trim();
        if (!title) {
          this.toast('⚠️ 请输入心愿名称');
          return;
        }
        Aether.Store.addGoal({
          title,
          icon: this.dom.goalIconInput.value.trim() || '🌠',
          deadline: this.dom.goalDeadlineInput.value || '2027-06',
          target: this.dom.goalTargetInput.value,
          saved: this.dom.goalSavedInput.value,
          color: '#00f0ff'
        });
        Aether.Sound.goalBoost();
        this.dom.goalTitleInput.value = '';
        this.dom.goalModal.classList.remove('open');
        this.toast(`🌠 新心愿舱「${title}」已成功点亮！`);
      });

      // Backdrop click close
      [this.dom.receiptModal, this.dom.dataModal, this.dom.goalModal].forEach((modal) => {
        modal.addEventListener('click', (e) => {
          if (e.target === modal) modal.classList.remove('open');
        });
      });
    }

    openDataModal() {
      Aether.Sound.click();
      this.dom.inputMonthlyBudget.value = Aether.Store.state.settings.monthlyBudget || 12000;
      this.dom.dataModal.classList.add('open');
    }

    toast(message) {
      const el = document.createElement('div');
      el.className = 'cyber-toast';
      el.textContent = message;
      this.dom.toastStack.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(8px)';
        el.style.transition = 'all 0.25s ease';
        setTimeout(() => el.remove(), 260);
      }, 2800);
    }

    escapeHTML(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    Aether.App = new AetherApp();
    Aether.App.init();
  });
})(window);
