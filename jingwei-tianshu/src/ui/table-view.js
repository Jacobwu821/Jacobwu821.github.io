/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Workspace 2: Literature & Matrix Stage
   Three Modes:
     1. table   — 精排学术表格 (含多选复选框、PageRank 基石指数、阅读态一键切换)
     2. gallery — 画廊卡片网格 (含公式快照与摘要防截断)
     3. compare — 多文献横向对比矩阵 (方法/公式/上下游/局限并排比较 + Markdown 导出)
   ========================================================================== */

import { NODE_TYPES, READING_STATES, RELATION_TYPES } from '../constants.js';
import { store } from '../store.js';
import { exportComparisonMarkdown } from '../utils/io.js';
import { icon, statusRingSvg } from '../utils/icons.js';
import { escapeHtml, renderLatex, renderMathExcerpt, renderMathText } from '../utils/math.js';

export function renderTableStage(container, actions) {
  const s = store.state;
  const visible = s.activeView === 'table';
  container.classList.toggle('hidden', !visible);
  container.classList.toggle('inspector-open', Boolean(s.selectedNodeId));
  if (!visible) return;

  const { nodes, edges, degrees, metrics } = store.getFilteredData();

  const sorted = [...nodes].sort((a, b) => {
    const dir = s.sortDir === 'asc' ? 1 : -1;
    if (s.sortBy === 'year') return ((a.year || 0) - (b.year || 0)) * dir;
    if (s.sortBy === 'relations') return ((degrees.get(a.id) || 0) - (degrees.get(b.id) || 0)) * dir;
    if (s.sortBy === 'impact') {
      return ((metrics.get(a.id)?.impactScore || 0) - (metrics.get(b.id)?.impactScore || 0)) * dir;
    }
    if (s.sortBy === 'type') return a.type.localeCompare(b.type) * dir;
    if (s.sortBy === 'authors') return (a.authors || '').localeCompare(b.authors || '') * dir;
    return a.title.localeCompare(b.title) * dir;
  });

  const sortArrow = (col) => (s.sortBy === col ? (s.sortDir === 'asc' ? ' ↑' : ' ↓') : '');

  // Determine comparison nodes (either user's selectedIds or top 3-4 keystones/pillars)
  let compareNodes = sorted.filter((n) => s.selectedIds.has(n.id));
  if (compareNodes.length === 0) {
    compareNodes = [...sorted]
      .sort(
        (a, b) =>
          Number(b.keystone) - Number(a.keystone) ||
          (metrics.get(b.id)?.impactScore || 0) - (metrics.get(a.id)?.impactScore || 0)
      )
      .slice(0, 4);
  }

  container.innerHTML = `
    <div class="stage-header">
      <div class="stage-title-group">
        <h2>文献清单与横向对比矩阵</h2>
        <span>匹配 ${sorted.length} 项${s.selectedIds.size > 0 ? ` · 已勾选 ${s.selectedIds.size} 项对比` : ''}</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <div class="segmented">
          <button class="segmented-btn ${s.tableMode === 'table' ? 'active' : ''}" data-tmode="table">
            ${icon('table')} 表格
          </button>
          <button class="segmented-btn ${s.tableMode === 'gallery' ? 'active' : ''}" data-tmode="gallery">
            ${icon('grid')} 画廊卡片
          </button>
          <button class="segmented-btn ${s.tableMode === 'compare' ? 'active' : ''}" data-tmode="compare">
            ${icon('columns')} 横向对比矩阵
          </button>
        </div>
        ${
          s.tableMode === 'compare'
            ? `<button class="btn btn-sm btn-soft" id="export-matrix-btn">${icon('download')} 导出对比表 (.md)</button>`
            : `<button class="btn btn-sm" id="export-md-btn" title="按研究脉络导出完整 Markdown 文献综述">${icon('fileText')} 导出综述</button>`
        }
      </div>
    </div>

    ${
      sorted.length === 0
        ? `<div class="empty-state">
            <h3>暂无匹配的文献或条目</h3>
            <p>调整左侧光谱筛选器，或创建新条目。</p>
            <button class="btn btn-primary" id="table-empty-add">${icon('plus')} 新建条目</button>
          </div>`
        : s.tableMode === 'table'
          ? _renderTableHtml(sorted, degrees, metrics, s.selectedNodeId, s.selectedIds, sortArrow)
          : s.tableMode === 'gallery'
            ? _renderGalleryHtml(sorted, degrees, metrics, s.selectedNodeId, s.selectedIds)
            : _renderCompareHtml(sorted, compareNodes, edges, metrics, s.selectedIds)
    }
  `;

  container.querySelectorAll('[data-tmode]').forEach((btn) => {
    btn.addEventListener('click', () => store.setTableMode(btn.dataset.tmode));
  });

  container.querySelector('#export-md-btn')?.addEventListener('click', () => actions.exportMarkdown());
  container.querySelector('#export-matrix-btn')?.addEventListener('click', () => {
    exportComparisonMarkdown(compareNodes, s.edges);
    actions.toast('已导出多文献横向对比矩阵 (.md)');
  });
  container.querySelector('#table-empty-add')?.addEventListener('click', () => actions.openEditor(null));

  container.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => store.setSort(th.dataset.sort));
  });

  container.querySelectorAll('[data-open-node]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-cycle-status]') || e.target.closest('[data-toggle-pick]')) return;
      store.selectNode(el.dataset.openNode);
    });
  });

  container.querySelectorAll('[data-toggle-pick]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      store.toggleMultiSelect(el.dataset.togglePick);
    });
  });

  container.querySelector('#clear-compare-picks')?.addEventListener('click', () => {
    store.clearMultiSelection();
  });

  container.querySelectorAll('[data-cycle-status]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.cycleStatus;
      const node = store.getNode(id);
      if (!node) return;
      const next = READING_STATES[node.status]?.next || 'read';
      store.patchNode(id, { status: next });
      actions.toast(`已切换为「${READING_STATES[next].label}」`);
    });
  });

  container.querySelectorAll('[data-wiki-id]').forEach((chip) => {
    chip.addEventListener('click', (e) => {
      e.stopPropagation();
      store.selectNode(chip.dataset.wikiId);
    });
  });
}

function _renderTableHtml(items, degrees, metrics, selectedId, selectedIds, sortArrow) {
  return `
    <div class="editorial-table-wrap">
      <table class="editorial-table">
        <thead>
          <tr>
            <th style="width:36px;" title="勾选加入横向对比矩阵">对比</th>
            <th class="sortable" data-sort="type">类型与状态${sortArrow('type')}</th>
            <th class="sortable" data-sort="title">标题与核心洞察${sortArrow('title')}</th>
            <th class="sortable" data-sort="authors">作者${sortArrow('authors')}</th>
            <th class="sortable" data-sort="year">年份${sortArrow('year')}</th>
            <th class="sortable" data-sort="impact">基石指数${sortArrow('impact')}</th>
            <th class="sortable" data-sort="relations">连线${sortArrow('relations')}</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map((n) => {
              const t = NODE_TYPES[n.type] || NODE_TYPES.paper;
              const st = READING_STATES[n.status] || READING_STATES.unread;
              const deg = degrees.get(n.id) || 0;
              const imp = metrics.get(n.id)?.impactScore || 0;
              const picked = selectedIds.has(n.id);
              return `
                <tr data-open-node="${n.id}" class="${selectedId === n.id ? 'selected' : ''}">
                  <td>
                    <input type="checkbox" ${picked ? 'checked' : ''} data-toggle-pick="${n.id}" style="accent-color:var(--accent);width:15px;height:15px;cursor:pointer;" title="加入横向对比矩阵" />
                  </td>
                  <td style="white-space:nowrap;">
                    <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-start;">
                      <span class="type-badge" style="--node-color:var(${t.colorVar});--node-soft:var(${t.softVar});">${t.label}</span>
                      <button class="status-pill-btn" data-status="${n.status}" data-cycle-status="${n.id}" title="点击切换阅读状态">
                        ${statusRingSvg(n.status, `var(${t.colorVar})`)}
                        <span>${st.label}</span>
                      </button>
                    </div>
                  </td>
                  <td class="table-title-cell">
                    <div class="table-paper-title">
                      ${n.keystone ? `<span style="color:var(--gold);display:inline-flex;" title="里程碑">${icon('starFilled')}</span>` : ''}
                      <span>${renderMathExcerpt(n.title, 140)}</span>
                    </div>
                    ${n.summary ? `<div class="table-paper-excerpt">${renderMathExcerpt(n.summary, 120)}</div>` : ''}
                  </td>
                  <td style="max-width:165px;color:var(--text-secondary);font-size:12.5px;">
                    ${escapeHtml(n.authors || '—')}
                    ${n.venue ? `<div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${escapeHtml(n.venue)}</div>` : ''}
                  </td>
                  <td style="font-family:var(--font-mono);font-size:12.5px;color:var(--text-secondary);">
                    ${n.year || '—'}
                  </td>
                  <td>
                    <div style="display:flex;align-items:center;gap:7px;">
                      <div class="pillar-bar-track" style="width:52px;"><div class="pillar-bar-fill" style="width:${imp}%;"></div></div>
                      <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-secondary);">${imp}</span>
                    </div>
                  </td>
                  <td style="font-family:var(--font-mono);font-size:12.5px;color:${deg > 0 ? 'var(--accent)' : 'var(--text-muted)'};font-weight:600;">
                    ${deg}
                  </td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function _renderGalleryHtml(items, degrees, metrics, selectedId, selectedIds) {
  return `
    <div class="gallery-grid">
      ${items
        .map((n) => {
          const t = NODE_TYPES[n.type] || NODE_TYPES.paper;
          const st = READING_STATES[n.status] || READING_STATES.unread;
          const deg = degrees.get(n.id) || 0;
          const imp = metrics.get(n.id)?.impactScore || 0;
          const picked = selectedIds.has(n.id);
          return `
            <article
              class="gallery-card ${selectedId === n.id ? 'selected' : ''}"
              style="--node-color:var(${t.colorVar});"
              data-open-node="${n.id}"
            >
              <div class="gallery-card-head">
                <div style="display:flex;align-items:center;gap:7px;">
                  <span class="type-badge" style="--node-color:var(${t.colorVar});--node-soft:var(${t.softVar});">${t.label}</span>
                  ${n.year ? `<span style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);">${n.year}</span>` : ''}
                  ${n.keystone ? `<span style="color:var(--gold);display:inline-flex;">${icon('starFilled')}</span>` : ''}
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button class="btn btn-xs ${picked ? 'btn-soft' : ''}" data-toggle-pick="${n.id}" title="加入横向对比矩阵">
                    ${picked ? '✓ 对比中' : '+ 对比'}
                  </button>
                  <button class="status-pill-btn" data-status="${n.status}" data-cycle-status="${n.id}" title="切换状态">
                    ${statusRingSvg(n.status, `var(${t.colorVar})`)}
                    <span>${st.label}</span>
                  </button>
                </div>
              </div>
              <div class="gallery-card-title">${renderMathExcerpt(n.title, 120)}</div>
              <div class="gallery-card-meta">${escapeHtml(n.authors || '未署作者')}${n.venue ? ` · ${escapeHtml(n.venue)}` : ''}</div>
              <div class="gallery-card-summary">${n.summary ? renderMathExcerpt(n.summary, 130) : '<span style="color:var(--text-muted);">暂无核心洞察摘要</span>'}</div>
              ${
                n.equations?.[0]
                  ? `<div style="padding:7px 10px;border-radius:8px;background:var(--equation-bg);font-size:12px;overflow-x:auto;text-align:center;">
                      ${renderLatex(n.equations[0].latex, false)}
                    </div>`
                  : ''
              }
              <div class="gallery-card-foot">
                <div style="display:flex;flex-wrap:wrap;gap:4px;">
                  ${(n.tags || []).slice(0, 3).map((tg) => `<span class="tag-pill">#${escapeHtml(tg)}</span>`).join('')}
                </div>
                <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">基石 P${imp} · ${deg}连</span>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>
  `;
}

function _renderCompareHtml(allSorted, compareNodes, edges, metrics, selectedIds) {
  const allNodes = store.state.nodes;
  const nodeMap = new Map(allNodes.map((n) => [n.id, n]));
  const isDefaultAuto = selectedIds.size === 0;

  return `
    <div class="compare-picker-bar">
      <span style="font-size:12px;font-weight:600;color:var(--text-secondary);margin-right:4px;">
        ${isDefaultAuto ? '默认展示核心里程碑（点击胶囊可自由增减对比列）：' : '对比池（点击切换）：'}
      </span>
      ${allSorted
        .map((n) => {
          const active = isDefaultAuto
            ? compareNodes.some((c) => c.id === n.id)
            : selectedIds.has(n.id);
          return `
            <button class="compare-chip ${active ? 'picked' : ''}" data-toggle-pick="${n.id}">
              <span>${escapeHtml(n.shortTitle || n.title.slice(0, 16))}</span>
              ${n.year ? `<span style="font-family:var(--font-mono);font-size:10.5px;opacity:0.75;">${n.year}</span>` : ''}
            </button>
          `;
        })
        .join('')}
      ${
        selectedIds.size > 0
          ? `<button class="sidebar-reset-link" id="clear-compare-picks" style="margin-left:auto;">恢复默认里程碑</button>`
          : ''
      }
    </div>

    <div class="compare-matrix-wrap">
      <table class="compare-matrix">
        <thead>
          <tr>
            <th class="row-dim-label">对比维度</th>
            ${compareNodes
              .map((n) => {
                const t = NODE_TYPES[n.type] || NODE_TYPES.paper;
                return `
                  <th data-open-node="${n.id}" style="cursor:pointer;">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
                      <span class="type-badge" style="--node-color:var(${t.colorVar});--node-soft:var(${t.softVar});">${t.label} · ${n.year || '—'}</span>
                      ${n.keystone ? `<span style="color:var(--gold);">${icon('starFilled')}</span>` : ''}
                    </div>
                    <div style="font-family:var(--font-serif);font-size:15.5px;font-weight:700;color:var(--text-primary);line-height:1.35;">
                      ${renderMathText(n.shortTitle || n.title)}
                    </div>
                    <div style="font-size:11.5px;font-weight:400;color:var(--text-muted);margin-top:3px;">
                      ${escapeHtml(n.title)}
                    </div>
                  </th>
                `;
              })
              .join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="row-dim-label">作者与出处</td>
            ${compareNodes
              .map(
                (n) => `
              <td>
                <div style="font-weight:500;color:var(--text-primary);">${escapeHtml(n.authors || '—')}</div>
                <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">${escapeHtml(n.venue || '—')} ${n.doi ? `· <span style="font-family:var(--font-mono);">${escapeHtml(n.doi)}</span>` : ''}</div>
              </td>`
              )
              .join('')}
          </tr>
          <tr>
            <td class="row-dim-label">学术地位指标</td>
            ${compareNodes
              .map((n) => {
                const m = metrics.get(n.id) || { impactScore: 0, bridgeScore: 0, citedByCount: 0 };
                return `
                  <td>
                    <div style="display:flex;flex-wrap:wrap;gap:6px;">
                      <span class="impact-badge">基石指数 P${m.impactScore}</span>
                      <span class="impact-badge">桥梁度 B${m.bridgeScore}</span>
                      <span class="impact-badge">被下游承接 ${m.citedByCount} 次</span>
                    </div>
                  </td>
                `;
              })
              .join('')}
          </tr>
          <tr>
            <td class="row-dim-label">核心洞察与贡献</td>
            ${compareNodes
              .map(
                (n) => `
              <td>${n.summary ? renderMathText(n.summary, allNodes) : '<span style="color:var(--text-muted);">—</span>'}</td>`
              )
              .join('')}
          </tr>
          <tr>
            <td class="row-dim-label">代表性数学公式</td>
            ${compareNodes
              .map((n) => {
                if (!n.equations?.length) return `<td style="color:var(--text-muted);">—</td>`;
                return `
                  <td>
                    ${n.equations
                      .map(
                        (eq) => `
                      <div style="margin-bottom:8px;padding:8px 10px;border-radius:8px;background:var(--equation-bg);overflow-x:auto;">
                        ${eq.label ? `<div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">${escapeHtml(eq.label)}</div>` : ''}
                        <div style="text-align:center;">${renderLatex(eq.latex, false)}</div>
                      </div>`
                      )
                      .join('')}
                  </td>
                `;
              })
              .join('')}
          </tr>
          <tr>
            <td class="row-dim-label">上游渊源 (溯源)</td>
            ${compareNodes
              .map((n) => {
                const outs = edges.filter((e) => e.source === n.id);
                if (!outs.length) return `<td style="color:var(--text-muted);">奠基起点（无前序依赖）</td>`;
                return `
                  <td>
                    ${outs
                      .map((e) => {
                        const tgt = nodeMap.get(e.target);
                        const rel = RELATION_TYPES[e.type] || RELATION_TYPES.related;
                        return `<div style="margin-bottom:5px;font-size:12px;"><strong style="color:var(${rel.colorVar});">${rel.label}</strong> → ${escapeHtml(tgt?.shortTitle || tgt?.title || '')}${e.note ? ` <span style="color:var(--text-muted);">(${escapeHtml(e.note)})</span>` : ''}</div>`;
                      })
                      .join('')}
                  </td>
                `;
              })
              .join('')}
          </tr>
          <tr>
            <td class="row-dim-label">下游影响 (演进)</td>
            ${compareNodes
              .map((n) => {
                const ins = edges.filter((e) => e.target === n.id);
                if (!ins.length) return `<td style="color:var(--text-muted);">前沿端点（尚无下游衍生）</td>`;
                return `
                  <td>
                    ${ins
                      .map((e) => {
                        const src = nodeMap.get(e.source);
                        const rel = RELATION_TYPES[e.type] || RELATION_TYPES.related;
                        return `<div style="margin-bottom:5px;font-size:12px;">← 被 <strong>${escapeHtml(src?.shortTitle || src?.title || '')}</strong> <span style="color:var(${rel.colorVar});">${rel.label}</span></div>`;
                      })
                      .join('')}
                  </td>
                `;
              })
              .join('')}
          </tr>
          <tr>
            <td class="row-dim-label">研究笔记与局限</td>
            ${compareNodes
              .map(
                (n) => `
              <td>${n.notes ? renderMathText(n.notes, allNodes) : '<span style="color:var(--text-muted);">—</span>'}</td>`
              )
              .join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;
}
