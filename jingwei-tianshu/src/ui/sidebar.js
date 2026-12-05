/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Left Analytics & Faceted Filter Rail
   Concentric Dual Reading/Deep Ring, Year Spark Histogram & Relation Legend
   ========================================================================== */

import { NODE_TYPE_LIST, READING_STATE_LIST, RELATION_TYPE_LIST } from '../constants.js';
import { store } from '../store.js';
import { computeDegrees } from '../utils/graph-analysis.js';
import { escapeHtml } from '../utils/math.js';

export function renderSidebar(container, backdrop) {
  const s = store.state;
  const isMobile = window.innerWidth <= 960;

  container.classList.toggle('collapsed', s.sidebarCollapsed);
  if (backdrop) {
    backdrop.classList.toggle('visible', isMobile && !s.sidebarCollapsed);
  }

  const allNodes = s.nodes;
  const allEdges = s.edges;
  const degrees = computeDegrees(allNodes, allEdges);

  const totalCount = allNodes.length;
  const readCount = allNodes.filter((n) => n.status === 'read' || n.status === 'deep').length;
  const deepCount = allNodes.filter((n) => n.status === 'deep').length;
  const orphanCount = allNodes.filter((n) => (degrees.get(n.id) || 0) === 0).length;
  const pct = totalCount > 0 ? Math.round((readCount / totalCount) * 100) : 0;
  const deepPct = totalCount > 0 ? Math.round((deepCount / totalCount) * 100) : 0;

  const C_outer = 2 * Math.PI * 26;
  const offsetOuter = C_outer * (1 - pct / 100);
  const C_inner = 2 * Math.PI * 19;
  const offsetInner = C_inner * (1 - deepPct / 100);

  const typeCounts = {};
  const statusCounts = {};
  const tagCounts = new Map();
  for (const n of allNodes) {
    typeCounts[n.type] = (typeCounts[n.type] || 0) + 1;
    statusCounts[n.status] = (statusCounts[n.status] || 0) + 1;
    for (const tg of n.tags || []) {
      tagCounts.set(tg, (tagCounts.get(tg) || 0) + 1);
    }
  }

  const topTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  const [boundMin, boundMax] = s.yearBounds;
  const [rangeMin, rangeMax] = s.yearRange;
  const span = Math.max(1, boundMax - boundMin);
  const binCount = Math.min(16, Math.max(6, span + 1));
  const bins = new Array(binCount).fill(0);
  for (const n of allNodes) {
    if (!Number.isFinite(n.year)) continue;
    const norm = span === 0 ? 0 : (n.year - boundMin) / span;
    const idx = Math.min(binCount - 1, Math.floor(norm * binCount));
    bins[idx]++;
  }
  const maxBin = Math.max(1, ...bins);

  const leftPct = span === 0 ? 0 : ((rangeMin - boundMin) / span) * 100;
  const rightPct = span === 0 ? 100 : ((rangeMax - boundMin) / span) * 100;

  container.innerHTML = `
    <!-- Concentric Dual Reading & Deep Mastery Hero -->
    <div class="sidebar-hero">
      <div class="progress-ring-wrap" title="外环已读率 ${pct}%（${readCount}/${totalCount}）· 内环鎏金精读率 ${deepPct}%（${deepCount} 篇）">
        <svg viewBox="0 0 64 64">
          <circle class="progress-ring-track" cx="32" cy="32" r="26"></circle>
          <circle
            class="progress-ring-fill"
            cx="32" cy="32" r="26"
            stroke-dasharray="${C_outer.toFixed(2)}"
            stroke-dashoffset="${offsetOuter.toFixed(2)}"
          ></circle>
          <circle cx="32" cy="32" r="19" fill="none" stroke="var(--bg-surface-muted)" stroke-width="3.5"></circle>
          <circle
            class="progress-ring-deep"
            cx="32" cy="32" r="19"
            stroke-dasharray="${C_inner.toFixed(2)}"
            stroke-dashoffset="${offsetInner.toFixed(2)}"
          ></circle>
        </svg>
        <div class="progress-ring-label">${pct}%<span>已读</span></div>
      </div>
      <div class="hero-metrics">
        <div class="hero-main-num">
          <strong>${totalCount}</strong>
          <span>条目 · ${allEdges.length} 脉络</span>
        </div>
        <div class="hero-sub-stats">
          <span>已读 ${readCount}</span>
          <span style="color:var(--gold);font-weight:600;">★ 精读 ${deepCount}</span>
        </div>
        ${
          orphanCount > 0
            ? `<button class="orphan-chip ${s.onlyOrphans ? 'active' : ''}" id="filter-orphan-btn" title="筛选尚未建立连线的孤立节点">
                ${s.onlyOrphans ? '✓ 仅显示孤立点' : `${orphanCount} 个待接入脉络`}
              </button>`
            : `<div style="margin-top:6px;font-size:11px;color:var(--type-concept);font-weight:500;">✦ 全图谱已贯通脉络</div>`
        }
      </div>
    </div>

    <!-- Node Type Filter -->
    <div class="sidebar-section">
      <div class="sidebar-section-head">
        <span class="sidebar-label">知识节点类型</span>
        ${store.hasActiveFilters() ? `<button class="sidebar-reset-link" id="reset-filters-btn">重置筛选</button>` : ''}
      </div>
      <div class="type-filter-list">
        ${NODE_TYPE_LIST.map((t) => {
          const active = s.activeTypes.has(t.id);
          const dimmed = s.activeTypes.size > 0 && !active;
          return `
            <button class="type-filter-row ${active ? 'active' : ''} ${dimmed ? 'dimmed' : ''}" data-filter-type="${t.id}">
              <span class="type-filter-left">
                <span class="shape-dot shape-${t.id}"></span>
                <span>${t.label}</span>
              </span>
              <span class="type-count">${typeCounts[t.id] || 0}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Reading Status Filter -->
    <div class="sidebar-section">
      <div class="sidebar-section-head">
        <span class="sidebar-label">研读深度</span>
      </div>
      <div class="status-chip-row">
        ${READING_STATE_LIST.map((st) => {
          const active = s.activeStatuses.has(st.id);
          const dimmed = s.activeStatuses.size > 0 && !active;
          return `
            <button class="status-chip ${active ? 'active' : ''} ${dimmed ? 'dimmed' : ''}" data-filter-status="${st.id}">
              <span>${st.label}</span>
              <span class="status-chip-num">${statusCounts[st.id] || 0}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Year Histogram & Dual Slider -->
    <div class="sidebar-section">
      <div class="sidebar-section-head">
        <span class="sidebar-label">年代光谱</span>
        <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-secondary);">${rangeMin} – ${rangeMax}</span>
      </div>
      <div class="year-filter-box">
        <div class="year-histogram">
          ${bins
            .map((cnt, idx) => {
              const binYear = boundMin + (idx / Math.max(1, binCount - 1)) * span;
              const out = binYear < rangeMin - 0.5 || binYear > rangeMax + 0.5;
              const hPct = cnt === 0 ? 8 : Math.max(18, Math.round((cnt / maxBin) * 100));
              return `<div class="hist-bar ${out ? 'out-of-range' : ''}" style="height:${hPct}%;" title="${Math.round(binYear)} 年附近：${cnt} 项"></div>`;
            })
            .join('')}
        </div>
        <div class="dual-range">
          <div class="dual-range-track"></div>
          <div class="dual-range-fill" style="left:${leftPct}%;width:${Math.max(0, rightPct - leftPct)}%;"></div>
          <input type="range" id="year-min-slider" min="${boundMin}" max="${boundMax}" value="${rangeMin}" aria-label="起始年份" />
          <input type="range" id="year-max-slider" min="${boundMin}" max="${boundMax}" value="${rangeMax}" aria-label="结束年份" />
        </div>
        <div class="year-range-labels">
          <span>${boundMin}</span>
          <span>${boundMax}</span>
        </div>
      </div>
    </div>

    <!-- Tag Cloud -->
    ${
      topTags.length > 0
        ? `<div class="sidebar-section">
            <div class="sidebar-section-head">
              <span class="sidebar-label">高频主题词</span>
            </div>
            <div class="tag-cloud">
              ${topTags
                .map(
                  ([tg, cnt]) => `
                <button class="tag-pill ${s.activeTags.has(tg) ? 'active' : ''}" data-filter-tag="${escapeHtml(tg)}">
                  #${escapeHtml(tg)} <span style="opacity:0.6;">${cnt}</span>
                </button>`
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    <!-- Interactive Relation Legend -->
    <div class="sidebar-section">
      <div class="sidebar-section-head">
        <span class="sidebar-label">学术关系图例</span>
        ${s.activeRelationType ? `<button class="sidebar-reset-link" id="clear-rel-filter">显示全部</button>` : ''}
      </div>
      <div class="legend-list">
        ${RELATION_TYPE_LIST.map((r) => {
          const isAct = s.activeRelationType === r.id;
          return `
            <div class="legend-row ${isAct ? 'active' : ''}" data-filter-rel="${r.id}" title="点击仅高亮筛选「${r.label}」关系">
              <svg class="legend-line-svg" viewBox="0 0 32 10">
                <line
                  x1="1" y1="5" x2="${r.directed ? 25 : 30}" y2="5"
                  stroke="var(${r.colorVar})"
                  stroke-width="2"
                  ${r.dash ? `stroke-dasharray="${r.dash}"` : ''}
                  stroke-linecap="round"
                />
                ${r.directed ? `<polygon points="24,2 31,5 24,8" fill="var(${r.colorVar})"/>` : ''}
              </svg>
              <span>${r.label}</span>
            </div>
          `;
        }).join('')}
        <div class="legend-footnote">
          空心=未读 · 实心=已读 · 双环=精读 · 鎏金星标=里程碑。按 <span class="kbd">G</span> 进入 3D 浑天星盘，按 <span class="kbd">P</span> 启动时光机。
        </div>
      </div>
    </div>
  `;

  container.querySelector('#filter-orphan-btn')?.addEventListener('click', () => {
    store.toggleOnlyOrphans();
  });

  container.querySelector('#reset-filters-btn')?.addEventListener('click', () => {
    store.resetFilters();
  });

  container.querySelectorAll('[data-filter-type]').forEach((btn) => {
    btn.addEventListener('click', () => store.toggleTypeFilter(btn.dataset.filterType));
  });

  container.querySelectorAll('[data-filter-status]').forEach((btn) => {
    btn.addEventListener('click', () => store.toggleStatusFilter(btn.dataset.filterStatus));
  });

  container.querySelectorAll('[data-filter-tag]').forEach((btn) => {
    btn.addEventListener('click', () => store.toggleTagFilter(btn.dataset.filterTag));
  });

  container.querySelectorAll('[data-filter-rel]').forEach((row) => {
    row.addEventListener('click', () => store.toggleRelationFilter(row.dataset.filterRel));
  });

  container.querySelector('#clear-rel-filter')?.addEventListener('click', () => {
    store.toggleRelationFilter(s.activeRelationType);
  });

  const minSlider = container.querySelector('#year-min-slider');
  const maxSlider = container.querySelector('#year-max-slider');
  minSlider?.addEventListener('input', () => {
    store.setYearRange(Number(minSlider.value), Number(maxSlider.value));
  });
  maxSlider?.addEventListener('input', () => {
    store.setYearRange(Number(minSlider.value), Number(maxSlider.value));
  });
}
