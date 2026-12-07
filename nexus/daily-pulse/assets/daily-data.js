/**
 * Pulse Daily — 专题导读（静态、AI 撰写、写于 2026-12，不会自动更新；实时内容由 daily.js 联网获取）
 * Shared between Master Personal Workbench (live preview) and Daily Pulse Reader.
 */
(function () {
  window.DAILY_PULSE_CATEGORIES = [
    { id: 'llm', code: '01', group: 'ai', name: '大模型与基座演进', icon: '🧠' },
    { id: 'agent', code: '02', group: 'ai', name: 'AI 编程与科研 Agent', icon: '⚡' },
    { id: 'embodied', code: '03', group: 'ai', name: '具身智能与硬科技', icon: '🦾' },
    { id: 'opensource', code: '04', group: 'ai', name: '开源社区与极客玩法', icon: '🛠' },
    { id: 'tech-daily', code: '05', group: 'news', name: '全球科技与商业早报', icon: '🌍' }
  ];

  window.DAILY_PULSE_OUTLETS = [
    { name: 'Hacker News 实时榜', url: 'https://news.ycombinator.com/', tag: '全球极客头条' },
    { name: 'GitHub Trending', url: 'https://github.com/trending', tag: '今日开源飙升' },
    { name: 'HuggingFace Daily Papers', url: 'https://huggingface.co/papers', tag: '每日热门 AI 论文' },
    { name: '机器之心 Jiqizhixin', url: 'https://www.jiqizhixin.com/', tag: '中文 AI 产业深度' },
    { name: '少数派 sspai', url: 'https://sspai.com/', tag: '数字生活与效率工具' },
    { name: 'TechCrunch AI', url: 'https://techcrunch.com/category/artificial-intelligence/', tag: '硅谷创投与产品' },
    { name: 'MIT Technology Review', url: 'https://www.technologyreview.com/', tag: '前沿硬科技评论' },
    { name: 'Reuters Technology', url: 'https://www.reuters.com/technology/', tag: '全球科技财经快讯' }
  ];

  window.DAILY_PULSE_ITEMS = [
    {
      id: 'ai-claude-code-workflows',
      category: 'agent',
      title: '多智能体协同编程与自动化部署成为个人开发者标配工作流',
      source: 'Anthropic Engineering',
      date: 'AI Agent 焦点',
      url: 'https://docs.anthropic.com/en/docs/claude-code/overview',
      tag: 'Coding Agent',
      summary: '从单轮代码补全迈向终端级自主工程代理（Agentic Coding）：支持直接读取本地多代码库目录、自动配置 GitHub Actions / GitHub Pages 流水线并完成端到端重构与部署验证。',
      insight: '个人科研与独立开发的生产力分水岭：以前写完本地 Python 仿真脚本只能自己跑命令行，现在配合 Web 壳与 Agent 可一键上云变成可视化交互网站。'
    },
    {
      id: 'ai-deepmind-science',
      category: 'agent',
      title: 'AI for Science 深度渗透物理与量子系统：从量子纠错解码到实验参数贝叶斯寻优',
      source: 'Google DeepMind Research',
      date: '科学智能前沿',
      url: 'https://deepmind.google/science/',
      tag: 'AI4Physics',
      summary: '强化学习与神经网络解码器（如 AlphaQubit 系列路线）正系统性进入超导表面码、中性原子重排控制以及高维光学腔冷原子冷却脉冲的闭环实时优化。',
      insight: '对腔 QED 实验极具实操参考价值：腔内原子装载、拉曼边带冷却与 vSTIRAP 脉冲波形优化非常适合引入贝叶斯优化（BO）与轻量强化学习脚本。'
    },
    {
      id: 'ai-deepseek-open',
      category: 'llm',
      title: '开源高推理密度架构与超低成本长上下文推理生态持续繁荣',
      source: 'DeepSeek GitHub',
      date: '基座大模型',
      url: 'https://github.com/deepseek-ai',
      tag: 'Open Weights',
      summary: '以稀疏混合专家（MoE）、原生多头潜在注意力（MLA）与强化学习推理链自演化为核心的开源权重体系，让本地工作站与低成本 API 处理百万字级文献库与复杂数学推导成为常态。',
      insight: '推理单价下降两个数量级后，个人完全可以搭建专属领域的自动化“文献预筛选 + 公式核验 + 代码翻译”流水线。'
    },
    {
      id: 'ai-pyodide-wasm',
      category: 'opensource',
      title: 'Pyodide 与 WebAssembly 科学计算栈成熟：零后端在静态网页直接运行 NumPy / SciPy',
      source: 'Pyodide Official',
      date: '极客架构玩法',
      url: 'https://pyodide.org/en/stable/',
      tag: 'WebAssembly Python',
      summary: '通过将 CPython 与 NumPy、SciPy、Matplotlib 编译至浏览器端 WebAssembly，纯静态托管网站（如 GitHub Pages）无需租用任何云服务器即可在访客本地浏览器直接执行 Python 物理仿真代码。',
      insight: '本站「04 腔光工坊」的 Python 沙盒用的就是它：脚本在访客自己的浏览器里执行，不需要服务器。首次加载要下载几十 MB。'
    },
    {
      id: 'ai-embodied-dexterity',
      category: 'embodied',
      title: '视觉-语言-动作（VLA）端到端模型推动通用人形与灵巧操作进入实测周期',
      source: 'HuggingFace LeRobot',
      date: '具身智能动态',
      url: 'https://github.com/huggingface/lerobot',
      tag: 'VLA & Robotics',
      summary: '开源具身智能工具链将低成本机械臂遥操作数据采集、模仿学习与世界模型仿真统一标准化，硬件控制与大模型多模态感知加速合流。',
      insight: '实验室自动化（Self-Driving Labs）同样受益于精密视觉伺服与低成本运动控制开源栈的普及。'
    },
    {
      id: 'news-quantum-industry',
      category: 'tech-daily',
      title: '全球容错量子计算路线收敛：中性原子阵列与超导玻色/擦除编码成两大焦点赛道',
      source: 'Quantum Computing Report',
      date: '硬科技产业早报',
      url: 'https://quantumcomputingreport.com/',
      tag: '量子计算产业',
      summary: '行业资本与国家级实验室路线图正从单纯比拼物理比特数，全面转向“逻辑量子比特纠错阈值以下运行”与“模块化光学互连扩展”，腔量子电动力学光子接口成为跨模块扩展刚需。',
      insight: '腔-原子相互作用正好卡在“高速非破坏中间测量”与“模块化光子互连”两个最核心的咽喉位置，学术与工业界双重高景气。'
    },
    {
      id: 'news-local-first-apps',
      category: 'tech-daily',
      title: 'Local-First（本地优先）个人数字工作台兴起：数据自主掌控回归主流',
      source: 'Ink & Switch / HN',
      date: '数字生活趋势',
      url: 'https://www.inkandswitch.com/local-first/',
      tag: 'Local-First OS',
      summary: '越来越多研究者与极客告别臃肿封闭的订阅制 SaaS，转向基于 JSON / Markdown / Git 仓库托管的“本地优先”个人网页套件——记账、文献、知识图谱与实验脚本全部掌控在自己仓库中。',
      insight: '永不担心笔记软件倒闭或涨价：代码与数据全部在自己的 GitHub 仓库里，随时导出、任何设备打开浏览器即用。'
    },
    {
      id: 'ai-mcp-ecosystem',
      category: 'opensource',
      title: 'Model Context Protocol (MCP) 生态爆发：打通本地文件系统、数据库与科学仪器的统一接口',
      source: 'Model Context Protocol',
      date: '开发者生态',
      url: 'https://modelcontextprotocol.io/',
      tag: 'MCP Standard',
      summary: '开放协议让各类 AI 客户端能够以标准化安全沙盒方式连接本地代码库、文献管理库、记账表格与浏览器自动化工具，大幅降低个人定制工作流门槛。',
      insight: '未来你的本地实验代码库与网页前端不仅能给人点按操作，也能直接暴露标准 Schema 供 AI 助手协同调用。'
    }
  ];
})();
