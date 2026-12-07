# 枢机 · 个人工作台（nexus/）

线上地址：<https://jacobwu821.github.io/nexus/>

纯静态网页，没有构建步骤，没有后端。改完文件推到 `main`，GitHub Pages 一两分钟后生效。

## 页面

| 路径 | 内容 |
|---|---|
| `nexus/` | 首页：搜索、待办、倒数日、常用链接、随手记、科研入口、实时 AI / 科技头条 |
| `nexus/ledger/` | 星轨账本：记账、预算、图表、月度小票 |
| `nexus/daily-pulse/` | AI 与科技资讯：右栏实时（Hacker News），左栏静态专题 |
| `nexus/research/` | 科研入口：论文、图谱链接、学术主页、小工具、公式便签 |
| `nexus/research/literature/` | 论文引用过的 6 篇文献 + 最新预印本检索入库（数据源 OpenAlex）；每条有 `addedAt` 加入时间 |
| `nexus/research/academic/` | 学术主页模板（空白草稿） |
| `nexus/research/lab-tools/` | F-P 腔估算、拉比谱、粗拟合、浏览器 Python 沙盒 |

知识图谱不在这个目录里：直接链接到同域名下已有的 `/mailuo/` 和 `/jingwei-tianshu/`。

## 数据存在哪里

- 待办、倒数日、随手记、自己加的链接、文献标记、便签：**只在当前浏览器的 localStorage 里**，不在仓库里，也不会自动跨设备同步。
- 换设备 / 换浏览器 / 清缓存前：首页右上角「⬇ 备份」下载 JSON，在新设备上「⬆ 恢复」。
- 仓库是公开的。不要把记账、待办这类私人内容写进 `assets/*.js` 提交。

## 改默认内容

| 想改什么 | 改哪个文件 |
|---|---|
| 首页默认链接 | `assets/portal-data.js` |
| 科研页的扩展链接、期刊链接 | `research/assets/research-data.js` |
| 文献库条目 | `research/literature/assets/papers-data.js` |
| 学术主页资料 | `research/academic/assets/profile-data.js` |
| 资讯页的静态专题 | `daily-pulse/assets/daily-data.js` |

## 注意

- 根目录的 `sw.js`（器材库的 service worker）已把 `nexus/` 排除在缓存之外；以后再加新的子站目录，也要在 `sw.js` 里加一行排除。
- 文献库条目的题录取自论文的 ref.bib；往 `papers-data.js` 里新增条目时必须写 `addedAt: 'YYYY-MM-DD'`（网页里添加的会自动填）。
- 记账本是 `nexus/ledger/`（星轨账本，纯前端）。数据在浏览器 localStorage 的 `aether_ledger_cosmos_v1` 里；首页的「一句话记账」加载 `ledger/js/nlp.js` 和 `ledger/js/store.js`，直接读写同一份数据。
- 小工具页只做估算，正式结果用自己的代码。
