/**
 * Nexus OS — 首页默认配置（公开仓库里的初始值）
 *
 * 注意：这个文件随仓库公开。这里只放「谁都能看」的默认链接。
 * 你在网页里记的账、待办、倒数日、自己加的链接都只存在当前浏览器的 localStorage 里，
 * 不会写回这个文件；换设备请用首页右上角的「备份 / 恢复」。
 */
(function () {
  window.NEXUS_MASTER_CONFIG = {
    ledger: {
      name: '我的记账本',
      // 自建记账本（Windows 上的 ledger 文件夹，start.bat 启动）在电脑本机的地址。
      // 手机 / 其他电脑要用 phone_access.bat 给出的 https://…ts.net 地址：在首页点「✎ 绑定记账本」填，只存在那台设备的浏览器里。
      url: 'http://127.0.0.1:8765',
      monthlyBudget: 0,   // 0 = 不设预算，不显示进度条
      currency: '€'
    },
    dailySites: [
      {
        id: 'site-mailuo',
        name: '脉络 · 文献图谱',
        url: '../mailuo/',
        badge: '自建 · 文献',
        desc: '读过的论文：标题、作者、核心内容与分支脉络'
      },
      {
        id: 'site-tianshu',
        name: '经纬 · 天枢',
        url: '../jingwei-tianshu/',
        badge: '自建 · 图谱',
        desc: '学术脉络星图与深度研读工作台'
      },
      {
        id: 'site-equip',
        name: '量子光学实验器材库',
        url: '../',
        badge: '自建 · 实验室',
        desc: '实验器材与元件查询'
      },
      {
        id: 'site-cpa',
        name: 'CPA 备考计时簿',
        url: '../cpa/',
        badge: '自建 · 计时',
        desc: '学习计时与记录'
      },
      {
        id: 'site-sharelatex',
        name: 'ShareLaTeX (GWDG)',
        url: 'https://sharelatex.gwdg.de/',
        badge: '论文写作',
        desc: '在线 LaTeX 写作'
      },
      {
        id: 'site-arxiv-new',
        name: 'arXiv quant-ph · 今日新文',
        url: 'https://arxiv.org/list/quant-ph/new',
        badge: '每日文献',
        desc: '每个工作日更新的 quant-ph 新提交列表'
      },
      {
        id: 'site-github',
        name: 'GitHub · 我的仓库',
        url: 'https://github.com/Jacobwu821?tab=repositories',
        badge: '代码',
        desc: '本站与其他项目的源码仓库'
      },
      {
        id: 'site-deepl',
        name: 'DeepL 翻译',
        url: 'https://www.deepl.com/translator',
        badge: '工具',
        desc: '邮件与英文表达互译'
      }
    ],
    defaultTodos: [],
    defaultCountdowns: [],
    defaultQuickExpenses: []
  };
})();
