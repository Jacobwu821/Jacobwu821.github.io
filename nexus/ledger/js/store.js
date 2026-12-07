/**
 * Aether Ledger - Reactive State Store, Curated Demo Cosmos & Persistence
 */
(function (global) {
  const Aether = (global.Aether = global.Aether || {});
  const STORAGE_KEY = 'aether_ledger_cosmos_v1';

  const DEFAULT_ACCOUNTS = [
    {
      id: 'cmb',
      name: '招行黑金储蓄卡',
      subtitle: 'CMB TITANIUM · 8842',
      icon: '💳',
      initialBalance: 42600,
      gradient: 'linear-gradient(135deg, #1e293b 0%, #0f172a 55%, #334155 100%)',
      accent: '#fbbf24'
    },
    {
      id: 'alipay',
      name: '支付宝·星云宝',
      subtitle: 'ALIPAY NEBULA · YIELD 2.4%',
      icon: '💠',
      initialBalance: 15800,
      gradient: 'linear-gradient(135deg, #0c4a6e 0%, #082f49 60%, #0284c7 100%)',
      accent: '#00f0ff'
    },
    {
      id: 'wechat',
      name: '微信灵动零钱',
      subtitle: 'WECHAT PULSE · INSTANT',
      icon: '🟢',
      initialBalance: 3650,
      gradient: 'linear-gradient(135deg, #064e3b 0%, #022c22 60%, #059669 100%)',
      accent: '#34d399'
    },
    {
      id: 'credit',
      name: '赛博棱镜信用舱',
      subtitle: 'CYBER CREDIT · LIMIT 50K',
      icon: '🔮',
      initialBalance: -2480,
      gradient: 'linear-gradient(135deg, #3b0764 0%, #1e1b4b 60%, #7e22ce 100%)',
      accent: '#c084fc'
    }
  ];

  const DEFAULT_CATEGORY_BUDGETS = {
    dining: 3000,
    housing: 4500,
    shopping: 2000,
    entertainment: 1200,
    transport: 800,
    growth: 1000,
    travel: 1500,
    medical: 600
  };

  function daysAgoISO(days) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return Aether.NLP.formatLocalISO(d);
  }

  function generateDemoTransactions() {
    // Rich, relatable story spanning the past 28 days up to today
    const templates = [
      { daysAgo: 0, time: '12:35', type: 'expense', amount: 38.5, category: 'dining', account: 'wechat', mood: 'essential', title: '轻食牛油果能量碗 + 冰美式', tags: ['工作日午餐'] },
      { daysAgo: 0, time: '09:12', type: 'expense', amount: 16.5, category: 'dining', account: 'alipay', mood: 'joy', title: '瑞幸生椰拿铁少冰', tags: ['早八续命'] },
      { daysAgo: 1, time: '20:45', type: 'expense', amount: 368.0, category: 'dining', account: 'credit', mood: 'social', title: '周末和老友吃海底捞夜宵', tags: ['聚餐', '快乐'] },
      { daysAgo: 1, time: '15:20', type: 'expense', amount: 248.0, category: 'entertainment', account: 'credit', mood: 'impulse', title: 'Steam 赛博朋克终极版扩展包', tags: ['冲动', '游戏'] },
      { daysAgo: 2, time: '18:00', type: 'income', amount: 3600.0, category: 'sidehustle', account: 'alipay', mood: 'growth', title: '独立交互设计私单尾款结算', tags: ['副业', '设计'] },
      { daysAgo: 2, time: '10:05', type: 'expense', amount: 54.0, category: 'transport', account: 'wechat', mood: 'essential', title: '暴雨早高峰滴滴专车', tags: ['通勤'] },
      { daysAgo: 3, time: '21:18', type: 'expense', amount: 142.0, category: 'growth', account: 'credit', mood: 'growth', title: 'AI 编程助手 Pro 月度订阅', tags: ['生产力', 'AI'] },
      { daysAgo: 3, time: '13:10', type: 'expense', amount: 46.0, category: 'dining', account: 'wechat', mood: 'essential', title: '日式豚骨拉面加溏心蛋', tags: ['午餐'] },
      { daysAgo: 4, time: '10:00', type: 'income', amount: 24500.0, category: 'salary', account: 'cmb', mood: 'essential', title: '星际科技月度税后薪资入账', tags: ['主业工资'] },
      { daysAgo: 4, time: '11:30', type: 'expense', amount: 4200.0, category: 'housing', account: 'cmb', mood: 'essential', title: '全景落地窗公寓月度房租', tags: ['固定支出'] },
      { daysAgo: 5, time: '19:40', type: 'expense', amount: 529.0, category: 'shopping', account: 'credit', mood: 'joy', title: '客制化磁轴机械键盘键帽套装', tags: ['桌面美学'] },
      { daysAgo: 6, time: '16:15', type: 'expense', amount: 218.0, category: 'medical', account: 'alipay', mood: 'joy', title: '猫咪主子进口冻干猫粮与猫砂', tags: ['养猫日常'] },
      { daysAgo: 7, time: '20:00', type: 'expense', amount: 128.0, category: 'entertainment', account: 'wechat', mood: 'joy', title: 'IMAX 科幻电影双人黄金座', tags: ['周末放映'] },
      { daysAgo: 8, time: '14:50', type: 'expense', amount: 89.0, category: 'growth', account: 'alipay', mood: 'growth', title: '《视觉复杂性》与设计精装书', tags: ['阅读'] },
      { daysAgo: 9, time: '22:10', type: 'expense', amount: 199.0, category: 'shopping', account: 'credit', mood: 'impulse', title: '深夜直播间氛围感极光投影灯', tags: ['冲动剁手'] },
      { daysAgo: 11, time: '19:05', type: 'expense', amount: 286.0, category: 'dining', account: 'alipay', mood: 'joy', title: '山姆会员店牛排与蓝莓采购', tags: ['超市囤货'] },
      { daysAgo: 12, time: '17:30', type: 'income', amount: 1580.0, category: 'sidehustle', account: 'alipay', mood: 'joy', title: '闲鱼出掉闲置微单定焦镜头', tags: ['断舍离', '回血'] },
      { daysAgo: 14, time: '09:40', type: 'expense', amount: 236.0, category: 'housing', account: 'alipay', mood: 'essential', title: '冬季电费燃气与千兆宽带账单', tags: ['生活缴费'] },
      { daysAgo: 16, time: '11:20', type: 'expense', amount: 680.0, category: 'travel', account: 'credit', mood: 'joy', title: '莫干山星空竹海民宿周末小住', tags: ['微度假'] },
      { daysAgo: 17, time: '15:45', type: 'expense', amount: 165.0, category: 'transport', account: 'alipay', mood: 'essential', title: '往返城际高铁一等座车票', tags: ['出行'] },
      { daysAgo: 19, time: '18:30', type: 'expense', amount: 320.0, category: 'growth', account: 'wechat', mood: 'growth', title: '24小时铁馆月度自由健身卡', tags: ['自律'] },
      { daysAgo: 21, time: '20:15', type: 'expense', amount: 268.0, category: 'dining', account: 'credit', mood: 'social', title: '请项目组搭档喝精品手冲与甜品', tags: ['社交'] },
      { daysAgo: 23, time: '12:50', type: 'income', amount: 620.0, category: 'sidehustle', account: 'cmb', mood: 'growth', title: '稳健债券与指数基金月度分红', tags: ['睡后收入'] },
      { daysAgo: 25, time: '21:00', type: 'expense', amount: 399.0, category: 'shopping', account: 'credit', mood: 'essential', title: '防风机能冲锋衣内胆换季购置', tags: ['穿搭'] }
    ];

    return templates.map((item, idx) => ({
      id: 'tx_demo_' + (1000 + idx),
      type: item.type,
      amount: item.amount,
      category: item.category,
      account: item.account,
      mood: item.mood,
      date: daysAgoISO(item.daysAgo),
      time: item.time,
      title: item.title,
      tags: item.tags,
      createdAt: Date.now() - item.daysAgo * 86400000 - idx * 1000
    }));
  }

  function generateDemoGoals() {
    return [
      {
        id: 'goal_iceland',
        title: '冰岛极光环岛双人探索',
        icon: '🌌',
        target: 28000,
        saved: 20400,
        color: '#00f0ff',
        deadline: '2027-03'
      },
      {
        id: 'goal_studio',
        title: '全息桌面 Mac Studio 工作站',
        icon: '🖥️',
        target: 16999,
        saved: 13200,
        color: '#c084fc',
        deadline: '2027-01'
      },
      {
        id: 'goal_freedom',
        title: '6个月数字游民安全护盾基金',
        icon: '🛡️',
        target: 60000,
        saved: 48500,
        color: '#10b981',
        deadline: '2027-08'
      }
    ];
  }

  class LedgerStore {
    constructor() {
      this.listeners = new Set();
      this.state = this.loadState();
      // 另一个标签页（例如枢机首页的「一句话记账」）改了账本时，这里跟着重新读取并刷新界面，
      // 否则本页下一次保存会用旧数据把对方刚记的那笔覆盖掉。
      window.addEventListener('storage', (e) => {
        if (e.key !== STORAGE_KEY) return;
        this.state = this.loadState();
        this.listeners.forEach((fn) => {
          try { fn(this.state, { type: 'external_sync' }); } catch (err) { console.error('Store listener error:', err); }
        });
      });
    }

    getDefaultState(empty = false) {
      return {
        version: 1,
        isDemo: !empty,
        settings: {
          theme: 'aurora',
          sound: true,
          monthlyBudget: 15000
        },
        accounts: JSON.parse(JSON.stringify(DEFAULT_ACCOUNTS)).map((a) =>
          empty ? { ...a, initialBalance: 0 } : a
        ),
        categoryBudgets: { ...DEFAULT_CATEGORY_BUDGETS },
        transactions: empty ? [] : generateDemoTransactions(),
        goals: empty ? [] : generateDemoGoals()
      };
    }

    loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.transactions)) {
            return {
              ...this.getDefaultState(false),
              ...parsed,
              settings: {
                ...this.getDefaultState(false).settings,
                ...(parsed.settings || {})
              }
            };
          }
        }
      } catch (e) {
        console.warn('Failed to read localStorage, falling back to an empty ledger:', e);
      }
      // 部署版：第一次打开是空白账本，避免真实记录和演示数据混在一起；
      // 想看演示效果，在「⚙️ 数据与预算」里点「恢复预设演示星系」。
      return this.getDefaultState(true);
    }

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (e) {
        console.warn('Failed to persist ledger state:', e);
      }
    }

    subscribe(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }

    emit(eventMeta = { type: 'update' }) {
      this.save();
      this.listeners.forEach((fn) => {
        try {
          fn(this.state, eventMeta);
        } catch (err) {
          console.error('Store listener error:', err);
        }
      });
    }

    addTransaction(txInput) {
      const now = new Date();
      const timeStr =
        txInput.time ||
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const tx = {
        id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        type: txInput.type === 'income' ? 'income' : 'expense',
        amount: Math.max(0.01, Math.round(Number(txInput.amount) * 100) / 100),
        category: txInput.category || (txInput.type === 'income' ? 'salary' : 'dining'),
        account: txInput.account || 'alipay',
        mood: txInput.mood || 'essential',
        date: txInput.date || Aether.NLP.formatLocalISO(now),
        time: timeStr,
        title: (txInput.title || '未命名账目').trim(),
        tags: Array.isArray(txInput.tags) ? txInput.tags : [],
        createdAt: Date.now()
      };

      this.state.transactions = [tx, ...this.state.transactions].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });

      this.emit({ type: 'add_transaction', transaction: tx });
      return tx;
    }

    deleteTransaction(id) {
      const target = this.state.transactions.find((t) => t.id === id);
      if (!target) return null;
      this.state.transactions = this.state.transactions.filter((t) => t.id !== id);
      this.emit({ type: 'delete_transaction', transaction: target });
      return target;
    }

    updateMonthlyBudget(amount) {
      const clean = Math.max(500, Math.round(Number(amount) || 12000));
      this.state.settings.monthlyBudget = clean;
      this.emit({ type: 'budget_updated' });
    }

    setTheme(theme) {
      this.state.settings.theme = theme;
      this.emit({ type: 'theme_changed', theme });
    }

    setSound(enabled) {
      this.state.settings.sound = Boolean(enabled);
      this.emit({ type: 'sound_changed', enabled: Boolean(enabled) });
    }

    boostGoal(goalId, addAmount) {
      const val = Math.max(1, Number(addAmount) || 0);
      const goal = this.state.goals.find((g) => g.id === goalId);
      if (!goal) return null;
      goal.saved = Math.min(goal.target * 1.5, Math.round((goal.saved + val) * 100) / 100);
      this.emit({ type: 'goal_boosted', goal, amount: val });
      return goal;
    }

    addGoal(goalData) {
      const newGoal = {
        id: 'goal_' + Date.now(),
        title: (goalData.title || '新星际心愿').trim(),
        icon: goalData.icon || '🌠',
        target: Math.max(100, Number(goalData.target) || 5000),
        saved: Math.max(0, Number(goalData.saved) || 0),
        color: goalData.color || '#00f0ff',
        deadline: goalData.deadline || '2027-06'
      };
      this.state.goals.unshift(newGoal);
      this.emit({ type: 'goal_added', goal: newGoal });
      return newGoal;
    }

    resetDemo() {
      const currentTheme = this.state.settings.theme;
      const currentSound = this.state.settings.sound;
      this.state = this.getDefaultState(false);
      this.state.settings.theme = currentTheme;
      this.state.settings.sound = currentSound;
      this.emit({ type: 'reset_demo' });
    }

    clearToEmpty() {
      const currentTheme = this.state.settings.theme;
      const currentSound = this.state.settings.sound;
      this.state = this.getDefaultState(true);
      this.state.settings.theme = currentTheme;
      this.state.settings.sound = currentSound;
      this.emit({ type: 'clear_empty' });
    }

    importData(jsonObj) {
      if (!jsonObj || !Array.isArray(jsonObj.transactions)) {
        throw new Error('无效的账本数据格式');
      }
      this.state = {
        ...this.getDefaultState(true),
        ...jsonObj,
        settings: {
          ...this.state.settings,
          ...(jsonObj.settings || {})
        }
      };
      this.emit({ type: 'imported' });
    }

    /**
     * Computes rich real-time financial telemetry across the cosmos
     */
    getTelemetry() {
      const { transactions, accounts, settings, categoryBudgets } = this.state;
      const now = new Date();
      const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      // Rolling 30 days & current month metrics
      const thirtyDaysAgo = daysAgoISO(29);

      let totalIncome30d = 0;
      let totalExpense30d = 0;
      let monthIncome = 0;
      let monthExpense = 0;

      const accountBalances = {};
      accounts.forEach((acc) => {
        accountBalances[acc.id] = acc.initialBalance;
      });

      const categoryTotals = {};
      const incomeCategoryTotals = {};
      const moodTotals = {
        essential: 0,
        joy: 0,
        growth: 0,
        social: 0,
        impulse: 0
      };

      transactions.forEach((tx) => {
        const amt = Number(tx.amount) || 0;
        if (accountBalances[tx.account] !== undefined) {
          accountBalances[tx.account] += tx.type === 'income' ? amt : -amt;
        }

        if (tx.date >= thirtyDaysAgo) {
          if (tx.type === 'income') {
            totalIncome30d += amt;
            incomeCategoryTotals[tx.category] = (incomeCategoryTotals[tx.category] || 0) + amt;
          } else {
            totalExpense30d += amt;
            categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + amt;
            if (moodTotals[tx.mood] !== undefined) {
              moodTotals[tx.mood] += amt;
            }
          }
        }

        if (tx.date.startsWith(currentMonthPrefix)) {
          if (tx.type === 'income') monthIncome += amt;
          else monthExpense += amt;
        }
      });

      // Use rolling 30d if current month has just started (e.g. Dec 1-5) so analytics are super rich,
      // while also exposing exact current-month numbers!
      const activeExpense = Math.max(monthExpense, totalExpense30d);
      const activeIncome = Math.max(monthIncome, totalIncome30d);

      const netWorth = Object.values(accountBalances).reduce((sum, v) => sum + v, 0);
      const budget = settings.monthlyBudget || 12000;
      const budgetUsedRatio = budget > 0 ? totalExpense30d / budget : 0;
      const shieldIntegrity = Math.max(0, Math.min(100, Math.round((1 - budgetUsedRatio) * 100)));
      const savingsRate = activeIncome > 0 ? Math.round(((activeIncome - activeExpense) / activeIncome) * 100) : 0;

      return {
        netWorth,
        totalIncome30d,
        totalExpense30d,
        netCashflow30d: totalIncome30d - totalExpense30d,
        monthIncome,
        monthExpense,
        budget,
        budgetRemaining: budget - totalExpense30d,
        budgetUsedRatio,
        shieldIntegrity,
        savingsRate,
        accountBalances,
        categoryTotals,
        incomeCategoryTotals,
        moodTotals,
        categoryBudgets
      };
    }
  }

  Aether.Store = new LedgerStore();
})(window);
