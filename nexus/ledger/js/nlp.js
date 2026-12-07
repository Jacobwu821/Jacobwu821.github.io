/**
 * Aether Ledger - Real-Time Natural Language Bookkeeping Parser (NLP)
 * Parses natural Chinese/English phrases into structured ledger records on the fly.
 */
(function (global) {
  const Aether = (global.Aether = global.Aether || {});

  const CATEGORIES = {
    dining: {
      id: 'dining',
      type: 'expense',
      name: '餐饮美食',
      icon: '🍜',
      color: '#00f0ff',
      orbitIndex: 0,
      keywords: [
        '海底捞', '火锅', '烧烤', '烤肉', '日料', '寿司', '拉面', '奶茶', '瑞幸', '星巴克',
        '喜茶', '霸王茶姬', '咖啡', '拿铁', '美式', '外卖', '美团', '饿了么', '早餐', '早饭',
        '午餐', '午饭', '晚餐', '晚饭', '夜宵', '宵夜', '麦当劳', '肯德基', '汉堡', '披萨',
        '买菜', '超市', '盒马', '山姆', '水果', '零食', '甜品', '蛋糕', '面包', '烘焙',
        '聚餐', '下馆子', '吃饭', '餐厅', '饭店', '食堂', '螺蛳粉', '麻辣烫', '轻食', '餐饮'
      ]
    },
    transport: {
      id: 'transport',
      type: 'expense',
      name: '交通出行',
      icon: '🚄',
      color: '#38bdf8',
      orbitIndex: 1,
      keywords: [
        '打车', '滴滴', '出租车', '网约车', '地铁', '公交', '乘车', '高铁', '火车', '动车',
        '机票', '飞机', '航班', '加油', '充电', '停车', '过路费', 'ETC', '共享单车', '哈啰',
        '美团单车', '洗车', '保养', '打的', '去机场', '交通', '出行'
      ]
    },
    shopping: {
      id: 'shopping',
      type: 'expense',
      name: '潮流购物',
      icon: '🛍️',
      color: '#c084fc',
      orbitIndex: 2,
      keywords: [
        '衣服', '外套', '裤子', '裙子', 'T恤', '球鞋', '鞋子', '穿搭', '淘宝', '天猫',
        '京东', '拼多多', '得物', '耳机', '键盘', '鼠标', '手机', '充电宝', '数据线', '数码',
        '护肤', '化妆品', '面膜', '口红', '香水', '洗发水', '纸巾', '日用品', '包包', '背包',
        '手表', '眼镜', '快递', '买衣服', '商场', '购物', '剁手'
      ]
    },
    entertainment: {
      id: 'entertainment',
      type: 'expense',
      name: '数码娱乐',
      icon: '🎮',
      color: '#f472b6',
      orbitIndex: 3,
      keywords: [
        '游戏', 'steam', 'switch', 'ps5', 'xbox', '黑神话', '赛博朋克', '原神', '充值', '皮肤',
        '电影', '电影票', 'IMAX', '演唱会', '音乐节', '话剧', '脱口秀', '展览', '看展', 'KTV',
        '剧本杀', '密室', '桌游', '台球', '电玩', '盲盒', '手办', '乐高', '会员', 'netflix',
        'b站', '大会员', 'spotify', 'apple music', '爱奇艺', '腾讯视频', '娱乐'
      ]
    },
    housing: {
      id: 'housing',
      type: 'expense',
      name: '居住生活',
      icon: '🏠',
      color: '#818cf8',
      orbitIndex: 4,
      keywords: [
        '房租', '租金', '房贷', '水费', '电费', '水电', '燃气', '物业', '暖气', '宽带',
        '网费', '话费', '流量', '手机费', '保洁', '家政', '维修', '家具', '宜家', '床品',
        '四件套', '收纳', '居住', '生活费'
      ]
    },
    growth: {
      id: 'growth',
      type: 'expense',
      name: '自我提升',
      icon: '🚀',
      color: '#34d399',
      orbitIndex: 5,
      keywords: [
        '买书', '图书', '书籍', '电子书', '得到', '课程', '网课', '培训', '考试', '报名费',
        '健身', '私教', '游泳', '瑜伽', '普拉提', '羽毛球', '网球', '跑步', '蛋白粉', '订阅',
        'claude', 'chatgpt', 'cursor', 'copilot', 'ai', '软件', '云服务器', '域名', '学习', '提升'
      ]
    },
    travel: {
      id: 'travel',
      type: 'expense',
      name: '探索旅行',
      icon: '🪐',
      color: '#fbbf24',
      orbitIndex: 6,
      keywords: [
        '酒店', '民宿', 'airbnb', '度假', '旅游', '旅行', '门票', '景区', '迪士尼', '环球影城',
        '露营', '滑雪', '潜水', '签证', '护照', '伴手礼', '特产', '自由行'
      ]
    },
    medical: {
      id: 'medical',
      type: 'expense',
      name: '健康宠物',
      icon: '🐾',
      color: '#fb7185',
      orbitIndex: 7,
      keywords: [
        '医院', '挂号', '看病', '买药', '药店', '感冒药', '维生素', '体检', '洗牙', '看牙',
        '眼镜片', '按摩', '理疗', '猫粮', '猫砂', '罐头', '狗粮', '宠物', '驱虫', '疫苗', '猫咪', '修勾'
      ]
    },
    salary: {
      id: 'salary',
      type: 'income',
      name: '主业薪资',
      icon: '💎',
      color: '#10b981',
      orbitIndex: 0,
      keywords: [
        '工资', '薪资', '薪水', '发薪', '月薪', '底薪', '年终奖', '绩效', '奖金', '提成',
        '补贴', '餐补', '交通补贴', '报销', '公积金'
      ]
    },
    sidehustle: {
      id: 'sidehustle',
      type: 'income',
      name: '副业理财',
      icon: '✨',
      color: '#f59e0b',
      orbitIndex: 1,
      keywords: [
        '兼职', '副业', '稿费', '设计费', '外包', '项目款', '咨询费', '私单', '闲鱼', '咸鱼',
        '二手', '卖出', '回血', '理财', '基金', '股票', '分红', '利息', '收益', '红包', '转账收入', '中奖'
      ]
    }
  };

  const MOODS = {
    essential: { id: 'essential', name: '刚需生存', icon: '⚡', color: '#38bdf8', desc: '维持运转的基础能量' },
    joy: { id: 'joy', name: '快乐投资', icon: '✨', color: '#a855f7', desc: '为热爱与愉悦买单' },
    growth: { id: 'growth', name: '长期主义', icon: '🚀', color: '#10b981', desc: '复利未来的自我升级' },
    social: { id: 'social', name: '人情联结', icon: '🤝', color: '#f59e0b', desc: '温暖的关系与陪伴' },
    impulse: { id: 'impulse', name: '冲动剁手', icon: '🔥', color: '#f43f5e', desc: '多巴胺上头瞬间' }
  };

  const ACCOUNT_KEYWORDS = [
    { id: 'cmb', keywords: ['招商银行卡', '招行黑金卡', '招行储蓄卡', '招行卡', '招商银行', '银行卡', '储蓄卡', '工资卡', '黑金卡', '招行', '招商'] },
    { id: 'alipay', keywords: ['支付宝', '余利宝', '余额宝', '花呗'] },
    { id: 'wechat', keywords: ['微信零钱', '微信支付', '微信'] },
    { id: 'credit', keywords: ['赛博信用舱', 'apple card', '信用卡', '信用舱', '白条', '透支'] }
  ];

  const INCOME_HINTS = [
    '工资', '薪资', '薪水', '发薪', '奖金', '年终奖', '绩效', '报销', '兼职', '副业',
    '稿费', '外包', '私单', '分红', '收益', '利息', '卖出', '回血', '收到红包', '入账', '收入'
  ];

  function formatLocalISO(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateFromText(rawText) {
    const now = new Date();
    let working = rawText;
    let targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let matchedLabel = '今天';

    // Explicit YYYY-MM-DD or YYYY/MM/DD
    const fullDateMatch = working.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (fullDateMatch) {
      const y = parseInt(fullDateMatch[1], 10);
      const m = parseInt(fullDateMatch[2], 10) - 1;
      const d = parseInt(fullDateMatch[3], 10);
      targetDate = new Date(y, m, d);
      matchedLabel = `${m + 1}月${d}日`;
      working = working.replace(fullDateMatch[0], ' ');
      return { date: formatLocalISO(targetDate), label: matchedLabel, cleaned: working };
    }

    // Chinese X月Y日 / X月Y号
    const cnDateMatch = working.match(/(\d{1,2})月(\d{1,2})[日号]?/);
    if (cnDateMatch) {
      const m = parseInt(cnDateMatch[1], 10) - 1;
      const d = parseInt(cnDateMatch[2], 10);
      targetDate = new Date(now.getFullYear(), m, d);
      matchedLabel = `${m + 1}月${d}日`;
      working = working.replace(cnDateMatch[0], ' ');
      return { date: formatLocalISO(targetDate), label: matchedLabel, cleaned: working };
    }

    if (working.includes('大前天')) {
      targetDate.setDate(targetDate.getDate() - 3);
      matchedLabel = '大前天';
      working = working.replace(/大前天/g, ' ');
    } else if (working.includes('前天')) {
      targetDate.setDate(targetDate.getDate() - 2);
      matchedLabel = '前天';
      working = working.replace(/前天/g, ' ');
    } else if (working.includes('昨天') || working.includes('昨日') || working.includes('昨晚')) {
      targetDate.setDate(targetDate.getDate() - 1);
      matchedLabel = '昨天';
      working = working.replace(/昨天|昨日/g, ' ');
    } else if (working.includes('今天') || working.includes('今日') || working.includes('刚才')) {
      matchedLabel = '今天';
      working = working.replace(/今天|今日|刚才/g, ' ');
    }

    return { date: formatLocalISO(targetDate), label: matchedLabel, cleaned: working };
  }

  function parseNaturalInput(inputStr, overrides = {}) {
    const raw = (inputStr || '').trim();
    if (!raw) {
      return {
        valid: false,
        raw: '',
        type: overrides.type || 'expense',
        amount: 0,
        category: overrides.category || 'dining',
        account: overrides.account || 'alipay',
        mood: overrides.mood || 'essential',
        date: overrides.date || formatLocalISO(new Date()),
        dateLabel: '今天',
        tags: [],
        title: ''
      };
    }

    // 1. Extract #tags
    const tags = [];
    let text = raw.replace(/#([^\s#]+)/g, (_, tag) => {
      tags.push(tag.trim());
      return ' ';
    });

    // 2. Extract date phrases BEFORE number parsing so "12月3日" isn't mistaken for amount!
    const dateInfo = parseDateFromText(text);
    text = dateInfo.cleaned;

    // 3. Detect explicit + / - amount or currency numbers
    // Ignore quantities immediately followed by count units like 杯/个/次/人/斤/天/月/折/号楼
    let detectedSign = null;
    let amount = 0;
    let matchedAmountToken = '';

    // Temporarily mask quantity expressions like "2杯", "3个人", "12月"
    const maskedForAmount = text.replace(
      /(?<![.\d])(\d+(?:\.\d+)?)\s*(杯|个|位|人|次|份|碗|瓶|盒|袋|斤|公里|天|周|个月|月|年|折|楼|号)/g,
      (m) => ' '.repeat(m.length)
    );

    const amountRegex = /([+-])?\s*(?:¥|￥|RMB|元)?\s*(\d+(?:\.\d{1,2})?)\s*(?:元|块|刀|w|万)?/gi;
    const candidates = [];
    let match;
    while ((match = amountRegex.exec(maskedForAmount)) !== null) {
      const fullChunk = text.slice(match.index, match.index + match[0].length);
      const sign = match[1] || null;
      let val = parseFloat(match[2]);
      if (/w|万/i.test(fullChunk)) {
        val *= 10000;
      }
      if (!isNaN(val) && val > 0) {
        candidates.push({
          val,
          sign,
          index: match.index,
          length: match[0].length,
          hasCurrencyMarker: /¥|￥|元|块|w|万|[+-]/i.test(fullChunk)
        });
      }
    }

    if (candidates.length > 0) {
      // Prefer candidate with explicit currency/sign marker, or the last standalone number in phrase
      const explicit = candidates.filter((c) => c.hasCurrencyMarker);
      const chosen = explicit.length > 0 ? explicit[explicit.length - 1] : candidates[candidates.length - 1];
      amount = Math.round(chosen.val * 100) / 100;
      detectedSign = chosen.sign;
      matchedAmountToken = text.slice(chosen.index, chosen.index + chosen.length);
      text = text.slice(0, chosen.index) + ' ' + text.slice(chosen.index + chosen.length);
    }

    // 4. Determine type (income vs expense)
    const lowerRaw = raw.toLowerCase();
    let type = overrides.type || null;
    if (!type) {
      if (detectedSign === '+') {
        type = 'income';
      } else if (detectedSign === '-') {
        type = 'expense';
      } else if (INCOME_HINTS.some((kw) => lowerRaw.includes(kw))) {
        type = 'income';
      } else {
        type = 'expense';
      }
    }

    // 5. Match Account
    let account = overrides.account || null;
    if (!account) {
      for (const acc of ACCOUNT_KEYWORDS) {
        for (const kw of acc.keywords) {
          if (lowerRaw.includes(kw.toLowerCase())) {
            account = acc.id;
            // Remove account word from clean title if standalone
            const accReg = new RegExp(kw, 'gi');
            text = text.replace(accReg, ' ');
            break;
          }
        }
        if (account) break;
      }
    }
    if (!account) {
      account = type === 'income' ? 'cmb' : 'alipay';
    }

    // 6. Match Category
    let category = overrides.category || null;
    if (!category) {
      let bestCat = null;
      let bestLen = 0;
      Object.values(CATEGORIES).forEach((cat) => {
        if (cat.type !== type) return;
        cat.keywords.forEach((kw) => {
          if (lowerRaw.includes(kw.toLowerCase()) && kw.length > bestLen) {
            bestCat = cat.id;
            bestLen = kw.length;
          }
        });
      });
      category = bestCat || (type === 'income' ? 'salary' : 'dining');
    } else {
      // Ensure category matches type if type changed
      if (CATEGORIES[category] && CATEGORIES[category].type !== type) {
        category = type === 'income' ? 'salary' : 'dining';
      }
    }

    // 7. Match Mood (from tags or text)
    let mood = overrides.mood || null;
    if (!mood) {
      const combined = (raw + ' ' + tags.join(' ')).toLowerCase();
      if (/冲动|剁手|后悔|上头|盲盒|皮肤/.test(combined)) {
        mood = 'impulse';
      } else if (/聚餐|朋友|同事|请客|礼物|红包|约会|爸妈|家人/.test(combined)) {
        mood = 'social';
      } else if (/书|课程|健身|学习|提升|ai|训练|复利/.test(combined) || category === 'growth') {
        mood = 'growth';
      } else if (/快乐|开心|爽|旅行|度假|电影|游戏|海底捞|火锅|演唱会|奶茶/.test(combined) || category === 'entertainment' || category === 'travel') {
        mood = 'joy';
      } else {
        mood = 'essential';
      }
    }

    // 8. Clean Title
    let cleanTitle = text
      .replace(/\b(支出|收入|花销|花费|入账)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanTitle) {
      cleanTitle = CATEGORIES[category] ? CATEGORIES[category].name : (type === 'income' ? '星轨收入' : '日常消费');
    }

    return {
      valid: amount > 0,
      raw,
      type,
      amount,
      category,
      account,
      mood,
      date: overrides.date || dateInfo.date,
      dateLabel: dateInfo.label,
      tags,
      title: cleanTitle,
      matchedAmountToken
    };
  }

  Aether.NLP = {
    CATEGORIES,
    MOODS,
    parseNaturalInput,
    formatLocalISO
  };
})(window);
