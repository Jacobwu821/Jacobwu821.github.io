/**
 * 腔光脉搏 — 文献库默认条目
 *
 * 2026-12-07：清空了原来的 20 篇，只保留硕士论文里引用过的 6 篇。
 *
 * 每条的来源：
 * - 题录（作者、期刊、卷、页、DOI）取自论文的 ref.bib，并用 OpenAlex 核对过；arXiv 编号来自 OpenAlex。
 * - summary 是按论文摘要用中文概述的，不含额外评价；formula 只放从原文核对过的式子（没有就留空）。
 * - addedAt 是这条文献加入本库的日期（YYYY-MM-DD）。以后新增条目必须写这个字段；
 *   在网页里「手动添加」或从检索结果「收入文献库」时会自动填当天日期。
 */
(function () {
  window.CAVITY_QED_CATEGORIES = [
    {
      id: 'theory',
      code: '01',
      name: '精细结构理论',
      enName: 'Fine-Structure Theory',
      desc: '超出傍轴近似的光束与谐振腔理论：非傍轴修正、自旋-轨道耦合、镜面像差'
    },
    {
      id: 'experiment',
      code: '02',
      name: '实验观测与表征',
      enName: 'Observation & Characterization',
      desc: '微腔共振谱与模式图样的测量，以及由此定量各种模式整形效应'
    },
    {
      id: 'mirror',
      code: '03',
      name: '镜面与 DBR',
      enName: 'Mirrors & DBR Coatings',
      desc: '介质膜反射镜的穿透深度及其对谐振条件的影响'
    },
    {
      id: 'other',
      code: '04',
      name: '其他 / 新增',
      enName: 'Others & New Additions',
      desc: '从检索结果收入或手动添加、还没有归到上面几类的文献'
    }
  ];

  window.CAVITY_QED_DEFAULT_PAPERS = [
    // ================= 01 精细结构理论 =================
    {
      id: 'vanexter-2022-fine',
      category: 'theory',
      zhTitle: '法布里-珀罗微腔谱中的精细结构',
      enTitle: 'Fine structure in Fabry-Perot microcavity spectra',
      authors: 'M. P. van Exter, M. Wubs, E. Hissink, C. Koks',
      affiliation: 'Leiden University',
      date: '2022',
      addedAt: '2026-12-07',
      source: 'Phys. Rev. A 106, 013501 (2022) / arXiv:2203.01638',
      journal: 'Physical Review A',
      volume: '106',
      pages: '013501',
      doi: '10.1103/PhysRevA.106.013501',
      arxivId: '2203.01638',
      url: 'https://doi.org/10.1103/PhysRevA.106.013501',
      pdfUrl: 'https://arxiv.org/pdf/2203.01638',
      schematic: 'fp-cavity',
      platform: 'Fabry-Pérot 微腔 · 微扰理论',
      regime: '平凹腔、球面镜，原文式 (34)',
      formula: '\\varphi_{\\mathrm{non}}=2\\pi\\Delta\\tilde\\nu=\\frac{1}{kR_m}\\left[\\tfrac18\\left(N^2+2N-4\\right)-\\tfrac38\\ell^2-\\ell s\\right]',
      summary: '傍轴标量理论下同一阶的横模频率简并；非傍轴矢量理论解除这一简并，每一阶出现谱的精细结构。文章对带边界条件的 Maxwell 方程做微扰，算出微腔的精细结构，说明它来自多种非傍轴效应，并由镜面像差共同决定。',
      insight: '',
      tags: ['Nonparaxial', 'Spin-Orbit', 'Perturbation Theory', 'PRA'],
      featured: false
    },
    {
      id: 'zeppenfeld-pinkse-2010',
      category: 'theory',
      zhTitle: '用椭球波函数计算法布里-珀罗谐振腔的精细结构',
      enTitle: 'Calculating the fine structure of a Fabry-Perot resonator using spheroidal wave functions',
      authors: 'M. Zeppenfeld, P. W. H. Pinkse',
      affiliation: 'Max-Planck-Institut für Quantenoptik',
      date: '2010',
      addedAt: '2026-12-07',
      source: 'Opt. Express 18, 9580 (2010) / arXiv:1003.4168',
      journal: 'Optics Express',
      volume: '18',
      number: '9',
      pages: '9580--9591',
      doi: '10.1364/OE.18.009580',
      arxivId: '1003.4168',
      url: 'https://doi.org/10.1364/OE.18.009580',
      pdfUrl: 'https://arxiv.org/pdf/1003.4168',
      schematic: 'fp-cavity',
      platform: '理想导体镜 Fabry-Pérot 腔 · 椭球波函数',
      regime: '自旋-轨道耦合，原文式 (42)',
      formula: '\\frac{\\lambda^{\\pm}_{m+1,\\sigma^+\\nu}}{\\lambda^{\\pm}_{m-1,\\sigma^-\\nu}}=\\exp\\!\\Big(\\frac{2im}{kR_\\pm}\\Big)',
      summary: '用椭球坐标下波动方程的解构造一组新的 Maxwell 方程矢量解，算出理想导体镜 Fabry-Pérot 腔的本征模和本征频率在短波长极限下的完整一阶修正。傍轴近似下简并的模式按总角动量分裂，其中包括轨道角动量与自旋角动量耦合造成的分裂。',
      insight: '',
      tags: ['Spheroidal Wave Functions', 'Spin-Orbit', 'Optics Express'],
      featured: false
    },
    {
      id: 'agrawal-pattanayak-1979',
      category: 'theory',
      zhTitle: '超出傍轴近似的高斯光束传播',
      enTitle: 'Gaussian beam propagation beyond the paraxial approximation',
      authors: 'G. P. Agrawal, D. N. Pattanayak',
      affiliation: '',
      date: '1979',
      addedAt: '2026-12-07',
      source: 'J. Opt. Soc. Am. 69, 575 (1979)',
      journal: 'Journal of the Optical Society of America',
      volume: '69',
      number: '4',
      pages: '575--578',
      doi: '10.1364/JOSA.69.000575',
      arxivId: '',
      url: 'https://doi.org/10.1364/JOSA.69.000575',
      pdfUrl: '',
      schematic: 'fp-cavity',
      platform: '自由空间高斯光束 · 角谱表示',
      regime: '原文式 (8)(22)',
      formula: 'E(\\mathbf r)=E^{(0)}(\\mathbf r)+f^2E^{(2)}(\\mathbf r),\\qquad f=\\frac{1}{k\\omega_0}',
      summary: '用角谱表示研究高斯光束的传播：场等于傍轴结果加上高阶的非高斯修正项，按 f² 展开，其中 f = 1/(kω₀)。二阶修正满足的方程与 Lax、Louisell、McKnight 的结果一致，并给出了数值结果显示对傍轴近似的修正。',
      insight: '',
      tags: ['Nonparaxial', 'Gaussian Beam', 'JOSA'],
      featured: false
    },

    // ================= 02 实验观测与表征 =================
    {
      id: 'koks-2022-observation',
      category: 'experiment',
      zhTitle: '微腔精细结构的观测',
      enTitle: 'Observation of microcavity fine structure',
      authors: 'C. Koks, F. B. Baalbergen, M. P. van Exter',
      affiliation: 'Leiden University',
      date: '2022',
      addedAt: '2026-12-07',
      source: 'Phys. Rev. A 105, 063502 (2022) / arXiv:2203.01200',
      journal: 'Physical Review A',
      volume: '105',
      pages: '063502',
      doi: '10.1103/PhysRevA.105.063502',
      arxivId: '2203.01200',
      url: 'https://doi.org/10.1103/PhysRevA.105.063502',
      pdfUrl: 'https://arxiv.org/pdf/2203.01200',
      schematic: 'fp-cavity',
      platform: '光学微腔 · 偏振分辨共振谱',
      regime: '',
      formula: '',
      summary: '实验表明光学微腔的共振谱具有类似原子光谱的精细结构。作者在谱中辨认出偏振分辨的模式，并区分出两种内禀来源：光学自旋-轨道耦合，以及非傍轴的传播与反射。这些效应是腔本身固有的，任何腔中都存在，不同于像散这类偶然效应。这一类比还预言了进一步的“超精细”分裂，在他们的微腔中由 Bragg 效应解释。',
      insight: '',
      tags: ['Experiment', 'Spin-Orbit', 'Polarization', 'PRA'],
      featured: false
    },
    {
      id: 'post-2025-characterization',
      category: 'experiment',
      zhTitle: '用共振谱和模式表征光学微腔',
      enTitle: 'Optical microcavity characterization via resonance spectra and modes',
      authors: 'Jonah Post, Chunjiang He, Corné Koks, Rudi van Velzen, Andrea Corazza, Yannik L. Fontana, Marcel Erbe, Richard J. Warburton, Martin P. van Exter',
      affiliation: 'Leiden University / University of Basel',
      date: '2025',
      addedAt: '2026-12-07',
      source: 'Phys. Rev. A 112, 033537 (2025) / arXiv:2505.06332',
      journal: 'Physical Review A',
      volume: '112',
      pages: '033537',
      doi: '10.1103/y63l-zwr5',
      arxivId: '2505.06332',
      url: 'https://doi.org/10.1103/y63l-zwr5',
      pdfUrl: 'https://arxiv.org/pdf/2505.06332',
      schematic: 'fp-cavity',
      platform: 'Open-access 平凹光学微腔',
      regime: '',
      formula: '',
      summary: '说明如何用共振谱和模式图样来表征并定量 open-access 平凹光学微腔中的各种模式整形效应。半解析理论基于对光场往返演化做微扰，包含多种镜面形状效应和非傍轴效应，并把此前的非傍轴理论推广到各向异性高斯形镜面。测量与分析表明这些效应可以分别辨认和定量：自旋-轨道耦合体现在共振模的偏振图样中，偏振层析给出形状引起的双折射和基模的偏振分裂。',
      insight: '',
      tags: ['Characterization', 'Anisotropic Mirror', 'Polarization Tomography', 'PRA'],
      featured: false
    },

    // ================= 03 镜面与 DBR =================
    {
      id: 'koks-2021-penetration',
      category: 'mirror',
      zhTitle: '微腔的谐振条件、品质因数和模体积由不同的穿透深度决定',
      enTitle: 'Microcavity resonance condition, quality factor, and mode volume are determined by different penetration depths',
      authors: 'C. Koks, M. P. van Exter',
      affiliation: 'Leiden University',
      date: '2021',
      addedAt: '2026-12-07',
      source: 'Opt. Express 29, 6879 (2021) / arXiv:2011.01310',
      journal: 'Optics Express',
      volume: '29',
      number: '5',
      pages: '6879--6889',
      doi: '10.1364/OE.412346',
      arxivId: '2011.01310',
      url: 'https://doi.org/10.1364/OE.412346',
      pdfUrl: 'https://arxiv.org/pdf/2011.01310',
      schematic: 'fp-cavity',
      platform: 'DBR 微腔',
      regime: '',
      formula: '',
      summary: '分布式布拉格反射镜（DBR）的穿透深度同时影响 DBR 微腔的谐振条件、品质因数和模体积。作者指出此前一些研究对穿透深度的描述不完整、所用公式有误，给出了包含三种不同穿透深度的完整分析，并用微腔实验测定其 DBR 的频率穿透深度和模式穿透深度，与理论预言比较。凡是把 DBR 当作等效硬镜面、而波长量级的长度又不能忽略的建模，都与这些结果有关。',
      insight: '',
      tags: ['DBR', 'Penetration Depth', 'Optics Express'],
      featured: false
    }
  ];
})();
