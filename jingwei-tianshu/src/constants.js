/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Domain Constants, Workspaces & Themes
   ========================================================================== */

export const STORAGE_KEY = 'jingwei_tianshu_v3';

export const THEMES = [
  { id: 'ivory', name: '宣纸晨光', subtitle: 'Warm Archival Paper' },
  { id: 'obsidian', name: '星夜天文台', subtitle: 'Midnight Observatory' },
  { id: 'celadon', name: '青瓷书斋', subtitle: 'Song Celadon Studio' },
  { id: 'dunhuang', name: '敦煌鎏金', subtitle: 'Imperial Star-Scroll' },
];

export const WORKSPACES = [
  { id: 'graph', label: '星图', fullLabel: '知识星图画布', icon: 'graph', key: '1' },
  { id: 'table', label: '矩阵', fullLabel: '文献清单与对比矩阵', icon: 'columns', key: '2' },
  { id: 'insights', label: '洞察', fullLabel: '基石指数与空白雷达', icon: 'radar', key: '3' },
  { id: 'studio', label: '研读', fullLabel: '双链精读与公式闪卡舱', icon: 'cards', key: '4' },
];

export const NODE_TYPES = {
  paper: {
    id: 'paper',
    label: '文献',
    en: 'Paper',
    colorVar: '--type-paper',
    softVar: '--type-paper-soft',
    ringVar: '--type-paper-ring',
    shape: 'circle',
  },
  concept: {
    id: 'concept',
    label: '概念',
    en: 'Concept',
    colorVar: '--type-concept',
    softVar: '--type-concept-soft',
    ringVar: '--type-concept-ring',
    shape: 'diamond',
  },
  method: {
    id: 'method',
    label: '方法',
    en: 'Method',
    colorVar: '--type-method',
    softVar: '--type-method-soft',
    ringVar: '--type-method-ring',
    shape: 'hex',
  },
  question: {
    id: 'question',
    label: '问题',
    en: 'Question',
    colorVar: '--type-question',
    softVar: '--type-question-soft',
    ringVar: '--type-question-ring',
    shape: 'ring',
  },
};

export const NODE_TYPE_LIST = Object.values(NODE_TYPES);

export const READING_STATES = {
  unread: { id: 'unread', label: '未读', next: 'read' },
  read: { id: 'read', label: '已读', next: 'deep' },
  deep: { id: 'deep', label: '精读', next: 'unread' },
};

export const READING_STATE_LIST = Object.values(READING_STATES);

export const RELATION_TYPES = {
  builds_on: {
    id: 'builds_on',
    label: '基于',
    colorVar: '--rel-builds_on',
    dash: '',
    directed: true,
  },
  improves: {
    id: 'improves',
    label: '改进',
    colorVar: '--rel-improves',
    dash: '',
    directed: true,
  },
  contradicts: {
    id: 'contradicts',
    label: '反驳',
    colorVar: '--rel-contradicts',
    dash: '6 4',
    directed: true,
  },
  uses_method: {
    id: 'uses_method',
    label: '使用方法',
    colorVar: '--rel-uses_method',
    dash: '',
    directed: true,
  },
  explores_concept: {
    id: 'explores_concept',
    label: '涉及概念',
    colorVar: '--rel-explores_concept',
    dash: '10 3',
    directed: true,
  },
  answers_question: {
    id: 'answers_question',
    label: '回答问题',
    colorVar: '--rel-answers_question',
    dash: '',
    directed: true,
  },
  related: {
    id: 'related',
    label: '相关',
    colorVar: '--rel-related',
    dash: '3 4',
    directed: false,
  },
};

export const RELATION_TYPE_LIST = Object.values(RELATION_TYPES);

export const GRAPH_LAYOUTS = [
  { id: 'branch', label: '脉络分支', short: '分支' },
  { id: 'timeline', label: '演化时间轴', short: '时间轴' },
  { id: 'force', label: '星图力导向', short: '星图' },
  { id: 'swimlane', label: '泳道矩阵', short: '泳道' },
  { id: 'celestial', label: '浑天星盘 3D', short: '天球 3D' },
];

export const BRANCH_GROUPINGS = [
  { id: 'thread', label: '按脉络' },
  { id: 'type', label: '按类型' },
  { id: 'decade', label: '按年代' },
  { id: 'status', label: '按阅读' },
];

export const SHORTCUTS = [
  { keys: ['⌘/Ctrl', 'K'], desc: '打开全局命令面板（检索文献、切换布局与主题）' },
  { keys: ['1', '2', '3', '4'], desc: '切换四大工作台（星图 / 矩阵 / 洞察雷达 / 双链研读舱）' },
  { keys: ['G'], desc: '一键切入「浑天星盘 3D」立体天球视图' },
  { keys: ['P'], desc: '启动 / 暂停「演化时光机」纪实回放' },
  { keys: ['M'], desc: '开关画布框选多选模式（也可 Cmd/Ctrl + 点击多选）' },
  { keys: ['L'], desc: '开关拖拽连线模式（或按住 Shift 拖拽任意节点）' },
  { keys: ['N'], desc: '新建文献 / 概念 / 方法 / 开放问题' },
  { keys: ['/'], desc: '聚焦顶部全局搜索框' },
  { keys: ['F'], desc: '画布视野自适应居中' },
  { keys: ['T'], desc: '快速在时间轴与力导向星图间切换' },
  { keys: ['E'], desc: '编辑当前选中条目' },
  { keys: ['⌘/Ctrl', 'Z'], desc: '撤销上一步修改（⌘⇧Z 重做）' },
  { keys: ['Esc'], desc: '关闭抽屉 / 退出溯源、时光机或框选模式' },
];
