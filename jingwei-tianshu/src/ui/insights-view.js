/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Workspace 3: Insights & Frontier Radar
   Features:
     - PageRank Foundational Pillars & Betweenness Bridge Leaderboard
     - Structural Hole & Cross-Lineage Hypothesis Detector (One-Click Bridge!)
     - Dialectical Contradictions & Paradigm Shifts (一键送入对比矩阵)
     - Crisp SVG Chronology & Relation Distribution Charts
   ========================================================================== */

import { NODE_TYPES, RELATION_TYPE_LIST, RELATION_TYPES } from '../constants.js';
import { store } from '../store.js';
import {
  computeThreads,
  detectResearchGaps,
} from '../utils/graph-analysis.js';
import { icon } from '../utils/icons.js';
import { escapeHtml } from '../utils/math.js';

export function renderInsightsStage(container, actions) {
  const s = store.state;
  const visible = s.activeView === 'insights';
  container.classList.toggle('hidden', !visible);
  container.classList.toggle('inspector-open', Boolean(s.selectedNodeId));
  if (!visible) return;

  const { nodes, edges, metrics } = store.getFilteredData();

  if (nodes.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>暂无数据可供拓扑洞察</h3>
        <p>请先加载预置学科星图或新建知识条目。</p>
        <button class="btn btn-primary" id="ins-load-preset">选择预置学科知识库</button>
      </div>
    `;
    container.querySelector('#ins-load-preset')?.addEventListener('click', () => {
      actions.openDatasetPicker();
    });
    return;
  }

  const threads = computeThreads(nodes, edges);
  const gaps = detectResearchGaps(nodes, edges);

  const rankedByImpact = [...nodes].sort(
    (a, b) => (metrics.get(b.id)?.impactScore || 0) - (metrics.get(a.id)?.impactScore || 0)
  );
  const rankedByBridge = [...nodes].sort(
    (a, b) => (metrics.get(b.id)?.bridgeScore || 0) - (metrics.get(a.id)?.bridgeScore || 0)
  );

  const topPillar = rankedByImpact[0];
  const topBridge = rankedByBridge[0];
  const activeThreadCount = threads.filter((t) => t.isThread).length;

  // Build SVG Chronology Chart Data
  const byYear = new Map();
  for (const n of nodes) {
    const y = n.year || new Date().getFullYear();
    byYear.set(y, (byYear.get(y) || 0) + 1);
  }
  const sortedYears = [...byYear.keys()].sort((a, b) => a - b);
  const maxYearCount = Math.max(1, ...byYear.values());

  // Relation distribution
  const relCounts = {};
  for (const e of edges) {
    relCounts[e.type] = (relCounts[e.type] || 0) + 1;
  }
  const maxRelCount = Math.max(1, ...Object.values(relCounts));

  container.innerHTML = `
    <div class="stage-header">
      <div class="stage-title-group">
        <h2>学术拓扑洞察与前沿空白雷达</h2>
        <span>基于图网络 PageRank、中介中心度与跨脉络结构洞算法实时推演</span>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-sm" id="ins-play-timelapse">${icon('play')} 播放学科演化史</button>
        <button class="btn btn-sm btn-soft" id="ins-3d-btn">${icon('globe')} 3D 天球俯瞰</button>
      </div>
    </div>

    <!-- Top KPI Cards -->
    <div class="insights-kpi-grid">
      <div class="kpi-card">
        <span class="kpi-card-label">知识脉络群落</span>
        <div class="kpi-card-val">${activeThreadCount || 1} <span style="font-size:14px;font-weight:500;color:var(--text-muted);">条主脉络</span></div>
        <span class="kpi-card-sub">共 ${nodes.length} 节点 · ${edges.length} 条有向演化关系</span>
      </div>

      <div class="kpi-card" style="cursor:pointer;" data-inspect-node="${topPillar?.id || ''}">
        <span class="kpi-card-label">首席理论基石 (PageRank)</span>
        <div class="kpi-card-val" style="font-size:20px;margin-top:3px;">${escapeHtml(topPillar?.shortTitle || topPillar?.title || '—')}</div>
        <span class="kpi-card-sub" style="color:var(--accent);font-weight:600;">基石指数 P${metrics.get(topPillar?.id)?.impactScore || 0} · 被承接 ${metrics.get(topPillar?.id)?.citedByCount || 0} 次</span>
      </div>

      <div class="kpi-card" style="cursor:pointer;" data-inspect-node="${topBridge?.id || ''}">
        <span class="kpi-card-label">核心跨界枢纽 (Betweenness)</span>
        <div class="kpi-card-val" style="font-size:20px;margin-top:3px;">${escapeHtml(topBridge?.shortTitle || topBridge?.title || '—')}</div>
        <span class="kpi-card-sub" style="color:var(--type-concept);font-weight:600;">桥梁中心度 B${metrics.get(topBridge?.id)?.bridgeScore || 0} · 连接上下游关键路径</span>
      </div>

      <div class="kpi-card">
        <span class="kpi-card-label">前沿结构洞与开放议题</span>
        <div class="kpi-card-val">${gaps.bridgeHypotheses.length + gaps.openQuestions.length} <span style="font-size:14px;font-weight:500;color:var(--text-muted);">项高潜线索</span></div>
        <span class="kpi-card-sub">${gaps.openQuestions.length} 个开放问题 · ${gaps.bridgeHypotheses.length} 条跨脉络桥接建议</span>
      </div>
    </div>

    <div class="insights-two-col">
      <!-- Panel 1: Structural Hole & Frontier Gap Radar -->
      <section class="insight-panel">
        <div class="insight-panel-head">
          <h3 class="insight-panel-title">${icon('radar')} 跨脉络结构洞与假说雷达</h3>
          <span style="font-size:11.5px;color:var(--text-muted);">自动探测尚未直接对话的高契合节点</span>
        </div>

        ${
          gaps.bridgeHypotheses.length === 0
            ? `<div style="padding:18px;border-radius:12px;background:var(--bg-surface-muted);color:var(--text-secondary);font-size:13px;">
                当前图谱高契合节点均已建立直接关联。添加更多跨领域文献或标签后，雷达将自动提示潜在交叉假说。
              </div>`
            : gaps.bridgeHypotheses
                .map((h, idx) => {
                  const relDef = RELATION_TYPES[h.suggestedRel] || RELATION_TYPES.related;
                  return `
                    <div class="gap-radar-card">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                        <span style="font-family:var(--font-mono);font-size:11px;font-weight:600;color:var(--accent);">
                          ✦ 潜在交叉假说 #${idx + 1} · 契合度 ${h.score}%
                        </span>
                        <button
                          class="btn btn-xs btn-primary"
                          data-bridge-src="${h.source.id}"
                          data-bridge-tgt="${h.target.id}"
                          data-bridge-rel="${h.suggestedRel}"
                          data-bridge-note="由天枢空白雷达辅助发现的交叉关联"
                        >
                          + 建立「${relDef.label}」连线
                        </button>
                      </div>
                      <div class="gap-nodes-bridge">
                        <span style="cursor:pointer;text-decoration:underline;text-underline-offset:3px;" data-inspect-node="${h.source.id}">
                          ${escapeHtml(h.source.shortTitle || h.source.title)}
                        </span>
                        <span style="color:var(--accent);font-family:var(--font-sans);font-size:12px;">—[${relDef.label}]→</span>
                        <span style="cursor:pointer;text-decoration:underline;text-underline-offset:3px;" data-inspect-node="${h.target.id}">
                          ${escapeHtml(h.target.shortTitle || h.target.title)}
                        </span>
                      </div>
                      <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(h.reason)}</div>
                    </div>
                  `;
                })
                .join('')
        }

        ${
          gaps.openQuestions.length > 0
            ? `<div style="margin-top:4px;">
                <div class="inspector-section-title">待攻克开放问题追踪 (${gaps.openQuestions.length})</div>
                <div style="display:flex;flex-direction:column;gap:8px;">
                  ${gaps.openQuestions
                    .map(
                      (oq) => `
                    <div class="pillar-row" data-inspect-node="${oq.node.id}">
                      <span class="shape-dot shape-question"></span>
                      <div style="flex:1;min-width:0;">
                        <div style="font-weight:600;font-size:13px;color:var(--text-primary);">${escapeHtml(oq.node.title)}</div>
                        <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">
                          ${
                            oq.answerCount === 0
                              ? '尚未关联解答文献 · 极具探索价值的前沿空白'
                              : `已有 ${oq.answerCount} 篇回应方案：${oq.solverNodes.map((s) => escapeHtml(s.shortTitle || s.title)).join('、')}`
                          }
                        </div>
                      </div>
                      <span class="impact-badge" style="color:var(--type-question);">${oq.answerCount} 解答</span>
                    </div>`
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      </section>

      <!-- Panel 2: PageRank Foundational Pillars Leaderboard -->
      <section class="insight-panel">
        <div class="insight-panel-head">
          <h3 class="insight-panel-title">${icon('starFilled')} 学术基石与枢纽排行榜</h3>
          <span style="font-size:11.5px;color:var(--text-muted);">点击可查看详情或点亮溯源</span>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${rankedByImpact
            .slice(0, 7)
            .map((n, i) => {
              const m = metrics.get(n.id) || { impactScore: 0, bridgeScore: 0, citedByCount: 0 };
              const t = NODE_TYPES[n.type] || NODE_TYPES.paper;
              return `
                <div class="pillar-row" data-inspect-node="${n.id}">
                  <div class="pillar-rank">${i + 1}</div>
                  <div style="flex:1;min-width:0;">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <span class="shape-dot shape-${t.id}"></span>
                      <span style="font-family:var(--font-serif);font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        ${escapeHtml(n.shortTitle || n.title)}
                      </span>
                      <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">${n.year || ''}</span>
                    </div>
                    <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">
                      被下游承接 ${m.citedByCount} 次 · 桥梁度 B${m.bridgeScore}
                    </div>
                  </div>
                  <div class="pillar-bar-track"><div class="pillar-bar-fill" style="width:${m.impactScore}%;"></div></div>
                  <span style="font-family:var(--font-mono);font-size:12px;font-weight:700;color:var(--accent);width:32px;text-align:right;">P${m.impactScore}</span>
                  <button class="btn btn-xs" data-trace-jump="${n.id}" title="在星图中点亮其上下游脉络">溯源</button>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>

    <div class="insights-two-col">
      <!-- Panel 3: Dialectical Contradictions & Paradigm Evolutions -->
      <section class="insight-panel">
        <div class="insight-panel-head">
          <h3 class="insight-panel-title">${icon('sparkles')} 学术争鸣与范式跃迁焦点</h3>
          <span style="font-size:11.5px;color:var(--text-muted);">反驳与重大改进脉络对</span>
        </div>

        ${
          gaps.dialectics.length === 0
            ? `<div style="color:var(--text-muted);font-size:13px;">暂无「反驳」或「改进」类型的争鸣连线。</div>`
            : `<div style="display:flex;flex-direction:column;gap:10px;">
                ${gaps.dialectics
                  .map((d) => {
                    const isContra = d.edge.type === 'contradicts';
                    return `
                      <div class="dialectic-card" style="border-left-color:var(${isContra ? '--rel-contradicts' : '--rel-improves'});">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                          <span style="font-size:11.5px;font-weight:700;color:var(${isContra ? '--rel-contradicts' : '--rel-improves'});">
                            ${isContra ? '⚡ 理论争鸣 / 反驳' : '↗ 范式演进 / 改进'}
                          </span>
                          <button class="btn btn-xs" data-compare-pair="${d.challenger.id},${d.thesis.id}">
                            并排对比 →
                          </button>
                        </div>
                        <div style="font-family:var(--font-serif);font-size:14px;font-weight:600;">
                          <span style="cursor:pointer;" data-inspect-node="${d.challenger.id}">${escapeHtml(d.challenger.shortTitle || d.challenger.title)} (${d.challenger.year || '—'})</span>
                          <span style="color:var(--text-muted);margin:0 6px;">${d.relLabel}</span>
                          <span style="cursor:pointer;" data-inspect-node="${d.thesis.id}">${escapeHtml(d.thesis.shortTitle || d.thesis.title)} (${d.thesis.year || '—'})</span>
                        </div>
                        ${d.edge.note ? `<div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(d.edge.note)}</div>` : ''}
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </section>

      <!-- Panel 4: Chronology & Relation Spectrum Charts -->
      <section class="insight-panel">
        <div class="insight-panel-head">
          <h3 class="insight-panel-title">${icon('graph')} 年代演进与关系光谱分布</h3>
        </div>

        <div>
          <div class="inspector-section-title">年代成果涌现分布</div>
          <div style="display:flex;align-items:flex-end;gap:8px;height:110px;padding:12px 10px 4px;border-radius:12px;background:var(--bg-surface-muted);">
            ${sortedYears
              .map((yr) => {
                const cnt = byYear.get(yr);
                const h = Math.max(16, Math.round((cnt / maxYearCount) * 76));
                return `
                  <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:24px;">
                    <span style="font-family:var(--font-mono);font-size:10px;color:var(--accent);font-weight:600;">${cnt}</span>
                    <div style="width:100%;max-width:28px;height:${h}px;border-radius:5px 5px 2px 2px;background:var(--accent-gradient);"></div>
                    <span style="font-family:var(--font-mono);font-size:10px;color:var(--text-muted);">${String(yr).slice(-2)}'</span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <div style="margin-top:4px;">
          <div class="inspector-section-title">知识关联语义构成</div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${RELATION_TYPE_LIST.map((r) => {
              const cnt = relCounts[r.id] || 0;
              const pctW = Math.round((cnt / maxRelCount) * 100);
              return `
                <div style="display:flex;align-items:center;gap:10px;font-size:12px;">
                  <span style="width:64px;color:var(--text-secondary);font-weight:500;">${r.label}</span>
                  <div style="flex:1;height:8px;border-radius:999px;background:var(--bg-surface-muted);overflow:hidden;">
                    <div style="width:${pctW}%;height:100%;border-radius:999px;background:var(${r.colorVar});"></div>
                  </div>
                  <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);width:22px;text-align:right;">${cnt}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </section>
    </div>
  `;

  // Wire Insight interactions
  container.querySelector('#ins-play-timelapse')?.addEventListener('click', () => {
    store.startTimelapse();
    actions.toast('已启动学科演化时光机');
  });

  container.querySelector('#ins-3d-btn')?.addEventListener('click', () => {
    store.setView('graph');
    store.setGraphLayout('celestial');
  });

  container.querySelectorAll('[data-inspect-node]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-trace-jump]') || e.target.closest('[data-bridge-src]')) return;
      const id = el.dataset.inspectNode;
      if (id) store.selectNode(id);
    });
  });

  container.querySelectorAll('[data-trace-jump]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      store.setTraceNode(btn.dataset.traceJump);
      actions.toast('已切回星图并点亮上下游溯源路径');
    });
  });

  container.querySelectorAll('[data-bridge-src]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const { bridgeSrc, bridgeTgt, bridgeRel, bridgeNote } = btn.dataset;
      store.addEdge(bridgeSrc, bridgeTgt, bridgeRel, bridgeNote);
      actions.toast('已采纳交叉假说并建立脉络连线（可按 ⌘Z 撤销）');
    });
  });

  container.querySelectorAll('[data-compare-pair]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const ids = btn.dataset.comparePair.split(',').filter(Boolean);
      store.setMultiSelection(ids);
      store.setTableMode('compare');
      store.setView('table');
    });
  });
}
