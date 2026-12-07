/**
 * Resonance Research Sub-Workbench — Default 5-Pillar & Extra Sites Config
 */
(function () {
  window.RESONANCE_RESEARCH_CONFIG = {
    coreModules: {
      literatureUrl: './literature/index.html',
      knowledgeGraphUrl: '../../jingwei-tianshu/',
      academicHomeUrl: './academic/index.html',
      labToolsUrl: './lab-tools/index.html'
    },
    extraResearchSites: [
      {
        id: 'ext-mailuo',
        name: '脉络 · 文献图谱',
        subtitle: 'Mailuo — 已读文献的分支脉络',
        url: '../../mailuo/',
        badge: '自建',
        desc: '读过的论文：标题、作者、核心内容；按分支展开的二维图谱'
      },
      {
        id: 'ext-overleaf',
        name: 'Overleaf · 论文手稿协作空间',
        subtitle: 'Online LaTeX',
        url: 'https://www.overleaf.com/project',
        badge: '写作协作',
        desc: '在线 LaTeX 写作；可粘贴「01 论文板块」里复制的 BibTeX（作者不全的条目先核对）'
      },
      {
        id: 'ext-alkali',
        name: 'Steck 碱金属原子光学跃迁手册',
        subtitle: '87Rb / 133Cs D-Line Reference Data',
        url: 'https://steck.us/alkalidata/',
        badge: '实验常数',
        desc: '腔原子耦合实验常备超精细结构分裂、偶极矩阵元、饱和光强与自发辐射率参考'
      },
      {
        id: 'ext-qutip',
        name: 'QuTiP · 开放量子系统文档',
        subtitle: 'Lindblad Master Equation & Wigner Plot',
        url: 'https://qutip.org/docs/latest/',
        badge: '数值仿真',
        desc: '主方程耗散动力学、光子二阶关联函数 g⁽²⁾(τ) 与腔猫态数值模拟 API 速查'
      }
    ],
    journalQuickLinks: [
      { name: 'arXiv · quant-ph 每日新文', url: 'https://arxiv.org/list/quant-ph/new', tag: 'Daily' },
      { name: 'arXiv · physics.atom-ph', url: 'https://arxiv.org/list/physics.atom-ph/new', tag: 'Cold Atoms' },
      { name: 'Physical Review Letters', url: 'https://journals.aps.org/prl/', tag: 'APS' },
      { name: 'PRX Quantum', url: 'https://journals.aps.org/prxquantum/', tag: 'APS' },
      { name: 'Nature Physics', url: 'https://www.nature.com/nphys/', tag: 'Nature' },
      { name: 'Quantum Journal', url: 'https://quantum-journal.org/', tag: 'Open Access' }
    ]
  };
})();
