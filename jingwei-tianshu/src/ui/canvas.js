/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Master Multi-Layout Graph Controller
   5 Signature Layouts:
     1. branch    — 脉络分支 (Astrolabe Core -> Clusters -> Cards + Cross Arcs)
     2. timeline  — 演化时间轴 (Era Columns, Year Milestones, Nova Highlights)
     3. force     — 星图力导向 (Physics Constellation + Semantic Thread Nebulae)
     4. swimlane  — 泳道矩阵 (Architectural Research Lineage Lanes)
     5. celestial — 浑天星盘 3D (60fps Interactive 3D Armillary Sphere)
   Plus: Eagle-Eye Minimap, Marquee Multi-Select Dock & Time-Lapse Cinema Bar!
   ========================================================================== */

import {
  BRANCH_GROUPINGS,
  GRAPH_LAYOUTS,
  NODE_TYPES,
  READING_STATES,
  RELATION_TYPES,
} from '../constants.js';
import { store } from '../store.js';
import { buildEpochNarratives, computeThreads } from '../utils/graph-analysis.js';
import { icon, statusRingSvg } from '../utils/icons.js';
import { escapeHtml, renderMathText } from '../utils/math.js';
import { Celestial3DEngine } from './celestial-3d.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#666';
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function shortAuthor(authors = '') {
  if (!authors) return '未署作者';
  const first = authors.split(',')[0].trim();
  return authors.includes(',') ? `${first} et al.` : first;
}

/** Monotone Chain 2D Convex Hull for Semantic Thread Nebula Clouds */
function convexHull(pts) {
  if (pts.length <= 2) return pts;
  const sorted = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

/** Smooth closed Catmull-Rom / quadratic padded hull SVG path */
function smoothPaddedHullPath(points, pad = 56) {
  if (points.length === 0) return '';
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;

  if (points.length === 1) {
    const r = pad;
    return `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`;
  }

  let hull = convexHull(points);
  if (hull.length === 2) {
    const [a, b] = hull;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = (-dy / len) * 28;
    const ny = (dx / len) * 28;
    hull = [
      { x: a.x + nx, y: a.y + ny },
      { x: b.x + nx, y: b.y + ny },
      { x: b.x - nx, y: b.y - ny },
      { x: a.x - nx, y: a.y - ny },
    ];
  }

  const expanded = hull.map((p) => {
    const vx = p.x - cx;
    const vy = p.y - cy;
    const len = Math.max(1, Math.hypot(vx, vy));
    return {
      x: p.x + (vx / len) * pad,
      y: p.y + (vy / len) * pad,
    };
  });

  const n = expanded.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const curr = expanded[i];
    const next = expanded[(i + 1) % n];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    if (i === 0) {
      const prev = expanded[(i - 1 + n) % n];
      d += `M ${(( prev.x + curr.x ) / 2).toFixed(1)} ${(( prev.y + curr.y ) / 2).toFixed(1)} `;
    }
    d += `Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)} `;
  }
  return d + 'Z';
}

export class GraphCanvasController {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks; // { onCreateNode, onOpenLinkPopover, onEdgeClick, onOpenCompare }

    this.cam = { x: 0, y: 0, k: 1 };
    this.worldBounds = { minX: 0, minY: 0, maxX: 900, maxY: 600 };
    this.nodeWorldCenters = new Map(); // id -> { x, y, type } for minimap & marquee

    // Interaction state
    this.isPanning = false;
    this.panStart = { x: 0, y: 0, camX: 0, camY: 0 };
    this.draggingNode = null;
    this.linkingState = null;
    this.marqueeState = null; // { startX, startY, curX, curY } in world coords
    this.minimapDragging = false;
    this.lastTapCanvas = 0;

    // Force simulation
    this.forceNodes = new Map();
    this.forceRaf = null;
    this.forceAlpha = 0;
    this.lastRenderSignature = '';

    this.tooltipEl = null;

    this._buildChrome();
    this.celestial3D = new Celestial3DEngine(this.celestialWrap, {
      onOpenLinkPopover: (sId, tId, x, y) => this.callbacks.onOpenLinkPopover?.(sId, tId, x, y),
      showTooltip: (x, y, html) => this._showTooltip(x, y, html),
      moveTooltip: (x, y) => this._moveTooltip(x, y),
      hideTooltip: () => this._hideTooltip(),
    });
    this._bindContainerEvents();
  }

  _buildChrome() {
    this.container.innerHTML = `
      <div class="canvas-toolbar-top" id="canvas-toolbar-top"></div>

      <div class="graph-svg-wrap" id="graph-svg-wrap">
        <svg class="graph-svg" id="graph-svg" aria-label="知识脉络画布">
          <defs id="graph-defs"></defs>
          <g id="graph-viewport"></g>
        </svg>
      </div>

      <div class="celestial-3d-wrap hidden" id="celestial-3d-wrap" aria-label="3D 浑天星盘"></div>

      <div id="multiselect-slot"></div>
      <div id="timelapse-slot"></div>

      <div class="canvas-bottom-hint" id="canvas-bottom-hint"></div>

      <div class="canvas-minimap" id="canvas-minimap" title="鹰眼星图导航：点击或拖拽快速平移视野">
        <div class="canvas-minimap-label">MINIMAP</div>
        <svg id="minimap-svg" viewBox="0 0 172 112"></svg>
      </div>

      <div class="canvas-zoom-dock" id="canvas-zoom-dock">
        <button class="zoom-dock-btn" data-zoom="in" title="放大 (+)">${icon('plus')}</button>
        <div class="zoom-level-readout" id="zoom-readout">100%</div>
        <button class="zoom-dock-btn" data-zoom="out" title="缩小 (-)">${icon('minus')}</button>
        <button class="zoom-dock-btn" data-zoom="fit" title="适应窗口 (F)">${icon('fit')}</button>
      </div>
    `;

    this.toolbarTop = this.container.querySelector('#canvas-toolbar-top');
    this.svgWrap = this.container.querySelector('#graph-svg-wrap');
    this.svg = this.container.querySelector('#graph-svg');
    this.defs = this.container.querySelector('#graph-defs');
    this.viewport = this.container.querySelector('#graph-viewport');
    this.celestialWrap = this.container.querySelector('#celestial-3d-wrap');
    this.multiSlot = this.container.querySelector('#multiselect-slot');
    this.timelapseSlot = this.container.querySelector('#timelapse-slot');
    this.hintEl = this.container.querySelector('#canvas-bottom-hint');
    this.minimapEl = this.container.querySelector('#canvas-minimap');
    this.minimapSvg = this.container.querySelector('#minimap-svg');
    this.zoomDock = this.container.querySelector('#canvas-zoom-dock');
    this.zoomReadout = this.container.querySelector('#zoom-readout');

    this.zoomDock.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-zoom]');
      if (!btn) return;
      const action = btn.dataset.zoom;
      const is3D = store.state.graphLayout === 'celestial';
      if (is3D) {
        if (action === 'in') this.celestial3D.zoomBy(1.18);
        if (action === 'out') this.celestial3D.zoomBy(0.84);
        if (action === 'fit') this.celestial3D.resetCamera();
        this.zoomReadout.textContent = `${Math.round(this.celestial3D.zoom * 100)}%`;
        return;
      }
      if (action === 'in') this.zoomBy(1.22);
      if (action === 'out') this.zoomBy(0.82);
      if (action === 'fit') this.fitToView(true);
    });
  }

  _bindContainerEvents() {
    this.svgWrap.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const rect = this.svgWrap.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        this.zoomAt(mx, my, factor);
      },
      { passive: false }
    );

    this.svgWrap.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (
        e.target.closest('[data-node-id]') ||
        e.target.closest('[data-cluster-id]') ||
        e.target.closest('[data-edge-id]')
      ) {
        return;
      }

      // Marquee Box Selection Mode (or Alt+Drag anywhere on canvas!)
      if (store.state.boxSelectMode || e.altKey) {
        const pt = this._clientToWorld(e.clientX, e.clientY);
        this.marqueeState = { startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y };
        this._renderMarqueeRect();
        this.svgWrap.setPointerCapture?.(e.pointerId);
        return;
      }

      const now = Date.now();
      if (now - this.lastTapCanvas < 300) {
        this.lastTapCanvas = 0;
        this.callbacks.onCreateNode?.();
        return;
      }
      this.lastTapCanvas = now;

      this.isPanning = true;
      this.svgWrap.classList.add('panning');
      this.panStart = { x: e.clientX, y: e.clientY, camX: this.cam.x, camY: this.cam.y };
      this.svgWrap.setPointerCapture?.(e.pointerId);
    });

    // Minimap click & drag navigation
    const jumpFromMinimap = (clientX, clientY) => {
      if (!this.minimapScale) return;
      const rect = this.minimapEl.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      const { scale, offsetX, offsetY, minX, minY } = this.minimapScale;
      const worldX = minX + (mx - offsetX) / scale;
      const worldY = minY + (my - offsetY) / scale;
      const stageRect = this.svgWrap.getBoundingClientRect();
      const inspectorOpen = Boolean(store.state.selectedNodeId) && window.innerWidth > 900;
      const availW = stageRect.width - (inspectorOpen ? 446 : 0);
      this.cam.x = availW / 2 - worldX * this.cam.k;
      this.cam.y = stageRect.height / 2 - worldY * this.cam.k;
      this._applyTransform(false);
    };

    this.minimapEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.minimapDragging = true;
      jumpFromMinimap(e.clientX, e.clientY);
      this.minimapEl.setPointerCapture?.(e.pointerId);
    });

    window.addEventListener('pointermove', (e) => {
      if (this.minimapDragging) {
        jumpFromMinimap(e.clientX, e.clientY);
        return;
      }
      if (this.marqueeState) {
        const pt = this._clientToWorld(e.clientX, e.clientY);
        this.marqueeState.curX = pt.x;
        this.marqueeState.curY = pt.y;
        this._renderMarqueeRect();
        return;
      }
      if (this.isPanning) {
        this.cam.x = this.panStart.camX + (e.clientX - this.panStart.x);
        this.cam.y = this.panStart.camY + (e.clientY - this.panStart.y);
        this._applyTransform(false);
      } else if (this.draggingNode) {
        const pt = this._clientToWorld(e.clientX, e.clientY);
        const fn = this.forceNodes.get(this.draggingNode.id);
        if (fn) {
          fn.x = pt.x;
          fn.y = pt.y;
          fn.vx = 0;
          fn.vy = 0;
          fn.pinned = true;
          this.draggingNode.moved = true;
          this._renderForceFrame();
        }
      } else if (this.linkingState) {
        const pt = this._clientToWorld(e.clientX, e.clientY);
        this.linkingState.curX = pt.x;
        this.linkingState.curY = pt.y;
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node-id]');
        const hoverId = el?.dataset?.nodeId || null;
        this.linkingState.hoverTargetId =
          hoverId && hoverId !== this.linkingState.sourceId ? hoverId : null;
        this._renderTempLinkWire();
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (this.minimapDragging) {
        this.minimapDragging = false;
      }
      if (this.marqueeState) {
        const { startX, startY, curX, curY } = this.marqueeState;
        this.marqueeState = null;
        this.viewport.querySelector('#marquee-rect')?.remove();
        const x1 = Math.min(startX, curX);
        const x2 = Math.max(startX, curX);
        const y1 = Math.min(startY, curY);
        const y2 = Math.max(startY, curY);
        if (x2 - x1 > 8 && y2 - y1 > 8) {
          const picked = [];
          for (const [id, c] of this.nodeWorldCenters.entries()) {
            if (c.x >= x1 && c.x <= x2 && c.y >= y1 && c.y <= y2) {
              picked.push(id);
            }
          }
          store.setMultiSelection(picked);
        }
      }
      if (this.isPanning) {
        this.isPanning = false;
        this.svgWrap.classList.remove('panning');
      }
      if (this.draggingNode) {
        const { id, moved } = this.draggingNode;
        const fn = this.forceNodes.get(id);
        this.draggingNode = null;
        if (fn && moved) {
          store.setNodePosition(id, fn.x, fn.y, true);
          this._updateForceBounds();
          this._renderMinimap();
        }
      }
      if (this.linkingState) {
        const { sourceId, hoverTargetId } = this.linkingState;
        this.linkingState = null;
        this._removeTempLinkWire();
        if (sourceId && hoverTargetId && sourceId !== hoverTargetId) {
          this.callbacks.onOpenLinkPopover?.(sourceId, hoverTargetId, e.clientX, e.clientY);
        }
      }
    });
  }

  _clientToWorld(clientX, clientY) {
    const rect = this.svgWrap.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.cam.x) / this.cam.k,
      y: (clientY - rect.top - this.cam.y) / this.cam.k,
    };
  }

  _applyTransform(animate = false) {
    if (animate) {
      this.viewport.style.transition = 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)';
      setTimeout(() => {
        this.viewport.style.transition = '';
      }, 360);
    }
    this.viewport.setAttribute(
      'transform',
      `translate(${this.cam.x.toFixed(2)}, ${this.cam.y.toFixed(2)}) scale(${this.cam.k.toFixed(4)})`
    );
    this.zoomReadout.textContent = `${Math.round(this.cam.k * 100)}%`;
    this._renderMinimapViewportOnly();
  }

  zoomAt(mx, my, factor) {
    const nextK = Math.max(0.26, Math.min(2.45, this.cam.k * factor));
    const ratio = nextK / this.cam.k;
    this.cam.x = mx - (mx - this.cam.x) * ratio;
    this.cam.y = my - (my - this.cam.y) * ratio;
    this.cam.k = nextK;
    this._applyTransform(false);
  }

  zoomBy(factor) {
    const rect = this.svgWrap.getBoundingClientRect();
    this.zoomAt(rect.width / 2, rect.height / 2, factor);
  }

  fitToView(animate = true) {
    if (store.state.graphLayout === 'celestial') {
      this.celestial3D.resetCamera();
      this.zoomReadout.textContent = '100%';
      return;
    }
    const rect = this.svgWrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const inspectorOpen = Boolean(store.state.selectedNodeId) && window.innerWidth > 900;
    const rightReserve = inspectorOpen ? 452 : 36;
    const leftReserve = 36;
    const topReserve = 76;
    const bottomReserve = store.state.timelapseActive ? 156 : 52;

    const availW = Math.max(220, rect.width - leftReserve - rightReserve);
    const availH = Math.max(180, rect.height - topReserve - bottomReserve);

    const b = this.worldBounds;
    const contentW = Math.max(120, b.maxX - b.minX);
    const contentH = Math.max(120, b.maxY - b.minY);

    const scale = Math.min(1.12, Math.max(0.3, Math.min(availW / contentW, availH / contentH)));
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;

    this.cam.k = scale;
    this.cam.x = leftReserve + availW / 2 - cx * scale;
    this.cam.y = topReserve + availH / 2 - cy * scale;
    this._applyTransform(animate);
  }

  centerOnNode(nodeId) {
    if (store.state.graphLayout === 'celestial') {
      this.celestial3D.flyToNode(nodeId);
      return;
    }
    const el = this.viewport.querySelector(`[data-node-id="${nodeId}"]`);
    if (!el) return;
    const x = Number(el.dataset.cx);
    const y = Number(el.dataset.cy);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const rect = this.svgWrap.getBoundingClientRect();
    const inspectorOpen = Boolean(store.state.selectedNodeId) && window.innerWidth > 900;
    const availW = rect.width - (inspectorOpen ? 452 : 0);
    this.cam.x = availW / 2 - x * this.cam.k;
    this.cam.y = rect.height / 2 - y * this.cam.k;
    this._applyTransform(true);
  }

  onResize() {
    if (store.state.graphLayout === 'celestial') {
      this.celestial3D.resize();
    } else {
      this.fitToView(false);
    }
  }

  _buildDefs() {
    this.defs.innerHTML = '';
    for (const rel of Object.values(RELATION_TYPES)) {
      const color = cssVar(rel.colorVar);
      const marker = createSvgEl('marker', {
        id: `arrow-${rel.id}`,
        viewBox: '0 0 10 10',
        refX: 8.5,
        refY: 5,
        markerWidth: 6.5,
        markerHeight: 6.5,
        orient: 'auto-start-reverse',
      });
      marker.appendChild(createSvgEl('path', { d: 'M 0 1.4 L 9 5 L 0 8.6 z', fill: color }));
      this.defs.appendChild(marker);
    }

    const accentColor = cssVar('--accent');
    const accentMarker = createSvgEl('marker', {
      id: 'arrow-accent',
      viewBox: '0 0 10 10',
      refX: 8.5,
      refY: 5,
      markerWidth: 7.5,
      markerHeight: 7.5,
      orient: 'auto-start-reverse',
    });
    accentMarker.appendChild(
      createSvgEl('path', { d: 'M 0 1.2 L 9.2 5 L 0 8.8 z', fill: accentColor })
    );
    this.defs.appendChild(accentMarker);

    const filter = createSvgEl('filter', {
      id: 'soft-glow',
      x: '-40%',
      y: '-40%',
      width: '180%',
      height: '180%',
    });
    filter.appendChild(createSvgEl('feGaussianBlur', { stdDeviation: '8', result: 'blur' }));
    const merge = createSvgEl('feMerge');
    merge.appendChild(createSvgEl('feMergeNode', { in: 'blur' }));
    merge.appendChild(createSvgEl('feMergeNode', { in: 'SourceGraphic' }));
    filter.appendChild(merge);
    this.defs.appendChild(filter);
  }

  _renderToolbar(filtered) {
    const s = store.state;
    const isBranch = s.graphLayout === 'branch';
    const is3D = s.graphLayout === 'celestial';

    const layoutButtons = GRAPH_LAYOUTS.map(
      (l) => `
      <button class="canvas-pill-btn ${s.graphLayout === l.id ? 'active' : ''}" data-layout="${l.id}">
        ${l.id === 'celestial' ? icon('globe') : ''}
        <span>${l.short}</span>
      </button>`
    ).join('');

    let secondaryBar = '';
    if (isBranch) {
      secondaryBar = `
        <div class="canvas-pill-bar">
          ${BRANCH_GROUPINGS.map(
            (g) => `
            <button class="canvas-pill-btn ${s.branchGrouping === g.id ? 'active' : ''}" data-grouping="${g.id}">
              ${g.label}
            </button>`
          ).join('')}
        </div>
      `;
    } else if (is3D) {
      secondaryBar = `
        <div class="canvas-pill-bar">
          <button class="canvas-pill-btn ${s.celestialAutoRotate ? 'accent-active' : ''}" data-canvas-action="orbit" title="开关天球自动星轨旋转">
            ${icon('compass')} 自转
          </button>
          <button class="canvas-pill-btn ${s.linkMode ? 'accent-active' : ''}" data-canvas-action="link" title="在 3D 星体间拖拽建立关系 (L)">
            ${icon('link')} 连线
          </button>
          <button class="canvas-pill-btn ${s.showLabels ? 'accent-active' : ''}" data-canvas-action="labels" title="显示或隐藏星标名称">
            ${icon('tag')} 标签
          </button>
        </div>
      `;
    } else {
      secondaryBar = `
        <div class="canvas-pill-bar">
          <button class="canvas-pill-btn ${s.linkMode ? 'accent-active' : ''}" data-canvas-action="link" title="拖拽节点建立脉络关系 (L)">
            ${icon('link')} 连线
          </button>
          <button class="canvas-pill-btn ${s.boxSelectMode ? 'accent-active' : ''}" data-canvas-action="box" title="框选多个条目进入横向对比矩阵 (M)">
            ${icon('boxSelect')} 框选
          </button>
          ${
            s.graphLayout === 'force'
              ? `<button class="canvas-pill-btn ${s.showNebula ? 'accent-active' : ''}" data-canvas-action="nebula" title="开关脉络星云团轮廓">
                  ${icon('nebula')} 星云
                </button>
                <button class="canvas-pill-btn ${s.showLabels ? 'accent-active' : ''}" data-canvas-action="labels" title="显示或隐藏标题标签">
                  ${icon('tag')} 标签
                </button>
                <button class="canvas-pill-btn" data-canvas-action="relayout" title="解除固定并重新物理排布">
                  ${icon('refresh')} 重排
                </button>`
              : `<button class="canvas-pill-btn" data-canvas-action="fit" title="自适应视图 (F)">
                  ${icon('fit')} 居中
                </button>`
          }
        </div>
      `;
    }

    const cinemaBar = `
      <div class="canvas-pill-bar">
        <button class="canvas-pill-btn cinema-btn ${s.timelapseActive ? 'active' : ''}" data-canvas-action="timelapse" title="启动或关闭演化时光机纪实回放 (P)">
          ${s.timelapseActive && s.timelapsePlaying ? icon('pause') : icon('play')}
          <span>演化放映</span>
        </button>
      </div>
    `;

    let traceBanner = '';
    if (s.traceNodeId) {
      const focusNode = store.getNode(s.traceNodeId);
      if (focusNode) {
        traceBanner = `
          <div class="trace-banner">
            ${icon('trace')}
            <span>溯源脉络：<strong>${escapeHtml(focusNode.shortTitle || focusNode.title)}</strong> · 上游 ${filtered.lineage.ancestors.size} · 下游 ${filtered.lineage.descendants.size}</span>
            <button class="trace-banner-exit" data-canvas-action="exit-trace">退出追踪</button>
          </div>
        `;
      }
    }

    this.toolbarTop.innerHTML = `
      <div class="canvas-pill-bar">${layoutButtons}</div>
      ${secondaryBar}
      ${cinemaBar}
      ${traceBanner}
    `;

    this.toolbarTop.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => store.setGraphLayout(btn.dataset.layout));
    });
    this.toolbarTop.querySelectorAll('[data-grouping]').forEach((btn) => {
      btn.addEventListener('click', () => store.setBranchGrouping(btn.dataset.grouping));
    });
    this.toolbarTop.querySelectorAll('[data-canvas-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.canvasAction;
        if (act === 'link') store.toggleLinkMode();
        if (act === 'box') store.toggleBoxSelectMode();
        if (act === 'labels') store.toggleLabels();
        if (act === 'nebula') store.toggleNebula();
        if (act === 'orbit') store.toggleCelestialRotate();
        if (act === 'timelapse') {
          if (s.timelapseActive) store.exitTimelapse();
          else store.startTimelapse();
        }
        if (act === 'relayout') {
          this.forceNodes.clear();
          store.clearPinnedPositions();
        }
        if (act === 'fit') this.fitToView(true);
        if (act === 'exit-trace') store.setTraceNode(null);
      });
    });

    // Contextual bottom hint
    if (s.timelapseActive) {
      this.hintEl.classList.add('hidden');
    } else {
      this.hintEl.classList.remove('hidden');
      if (s.linkMode) {
        this.hintEl.textContent = '连线模式已开启：从任意节点拖向目标节点建立学术关系 · 按 Esc 退出';
      } else if (s.boxSelectMode) {
        this.hintEl.textContent = '框选模式已开启：在画布拖拽拉框即可批量选中条目进行横向对比 · 按 Esc 退出';
      } else if (is3D) {
        this.hintEl.textContent = '3D 浑天星盘：拖拽自由旋转天球 · 滚轮缩放 · 点击星体平滑飞行对焦 · Shift+拖拽连线';
      } else if (isBranch) {
        this.hintEl.textContent = '点击中间分组展开脉络 · Cmd/Ctrl+点击可多选对比 · 双击空白新建条目';
      } else if (s.graphLayout === 'force') {
        this.hintEl.textContent = '拖动节点可固定位置 · Shift+拖拽连线 · Alt+拉框多选对比 · 按 P 开启演化时光机';
      } else {
        this.hintEl.textContent = 'Shift+拖拽卡片快速连线 · Cmd/Ctrl+点击多选对比 · 滚轮定点缩放';
      }
    }

    const inspOpen = Boolean(s.selectedNodeId);
    this.svgWrap.classList.toggle('linking', s.linkMode);
    this.svgWrap.classList.toggle('box-selecting', s.boxSelectMode);
    this.celestialWrap.classList.toggle('linking', s.linkMode);
    this.toolbarTop.classList.toggle('inspector-open', inspOpen);
    this.zoomDock.classList.toggle('inspector-open', inspOpen);
    this.minimapEl.classList.toggle('inspector-open', inspOpen);
    this.minimapEl.classList.toggle('hidden', is3D || !s.showMinimap || filtered.nodes.length === 0);
  }

  _renderMultiSelectDock() {
    const s = store.state;
    if (s.selectedIds.size === 0 || s.timelapseActive) {
      this.multiSlot.innerHTML = '';
      return;
    }
    const inspOpen = Boolean(s.selectedNodeId);
    this.multiSlot.innerHTML = `
      <div class="multiselect-dock ${inspOpen ? 'inspector-open' : ''}">
        <span class="multiselect-count">已选 ${s.selectedIds.size} 项</span>
        <button class="btn btn-sm btn-primary" id="ms-compare-btn">${icon('columns')} 横向对比矩阵</button>
        <button class="btn btn-sm" id="ms-deep-btn">标为精读</button>
        <button class="btn btn-sm" id="ms-read-btn">标为已读</button>
        <button class="icon-btn" style="width:26px;height:26px;" id="ms-clear-btn" title="清空多选">${icon('close')}</button>
      </div>
    `;
    this.multiSlot.querySelector('#ms-compare-btn')?.addEventListener('click', () => {
      this.callbacks.onOpenCompare?.();
    });
    this.multiSlot.querySelector('#ms-deep-btn')?.addEventListener('click', () => {
      store.batchPatchNodes(s.selectedIds, { status: 'deep' });
    });
    this.multiSlot.querySelector('#ms-read-btn')?.addEventListener('click', () => {
      store.batchPatchNodes(s.selectedIds, { status: 'read' });
    });
    this.multiSlot.querySelector('#ms-clear-btn')?.addEventListener('click', () => {
      store.clearMultiSelection();
    });
  }

  _renderTimelapseDock() {
    const s = store.state;
    if (!s.timelapseActive) {
      this.timelapseSlot.innerHTML = '';
      return;
    }

    const narratives = buildEpochNarratives(s.nodes, s.edges);
    if (!narratives.length) {
      this.timelapseSlot.innerHTML = '';
      return;
    }

    const minY = narratives[0].year;
    const maxY = narratives[narratives.length - 1].year;
    const activeEpoch =
      [...narratives].reverse().find((ep) => ep.year <= s.timelapseYear) || narratives[0];
    const inspOpen = Boolean(s.selectedNodeId);

    this.timelapseSlot.innerHTML = `
      <div class="timelapse-dock ${inspOpen ? 'inspector-open' : ''}">
        <div class="timelapse-narrative">
          <div class="timelapse-era-badge">${s.timelapseYear}</div>
          <div class="timelapse-story">
            <div class="timelapse-story-headline">${escapeHtml(activeEpoch.headline)}</div>
            <div class="timelapse-story-body">${escapeHtml(activeEpoch.body)}</div>
          </div>
        </div>

        <div class="timelapse-controls">
          <button class="icon-btn" style="width:30px;height:30px;" id="tl-prev-btn" title="上一关键纪元">${icon('stepBack')}</button>
          <button class="btn btn-sm btn-primary" id="tl-play-btn" style="border-radius:999px;padding:5px 13px;">
            ${s.timelapsePlaying ? icon('pause') : icon('play')}
            <span>${s.timelapsePlaying ? '暂停' : '播放'}</span>
          </button>
          <button class="icon-btn" style="width:30px;height:30px;" id="tl-next-btn" title="下一关键纪元">${icon('stepForward')}</button>

          <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">${minY}</span>
          <input
            type="range"
            class="timelapse-scrubber"
            id="tl-scrubber"
            min="${minY}"
            max="${maxY}"
            value="${s.timelapseYear}"
            aria-label="演化年份进度轴"
          />
          <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">${maxY}</span>

          <button class="btn btn-xs" id="tl-speed-btn" title="切换播放倍速">${s.timelapseSpeed}x</button>
          <button class="btn btn-xs" id="tl-exit-btn">退出</button>
        </div>
      </div>
    `;

    this.timelapseSlot.querySelector('#tl-prev-btn')?.addEventListener('click', () => {
      store.toggleTimelapsePlay(false);
      store.stepTimelapse(-1);
    });
    this.timelapseSlot.querySelector('#tl-play-btn')?.addEventListener('click', () => {
      store.toggleTimelapsePlay();
    });
    this.timelapseSlot.querySelector('#tl-next-btn')?.addEventListener('click', () => {
      store.toggleTimelapsePlay(false);
      store.stepTimelapse(1);
    });
    this.timelapseSlot.querySelector('#tl-scrubber')?.addEventListener('input', (e) => {
      store.setTimelapseYear(Number(e.target.value), true);
    });
    this.timelapseSlot.querySelector('#tl-speed-btn')?.addEventListener('click', () => {
      store.cycleTimelapseSpeed();
    });
    this.timelapseSlot.querySelector('#tl-exit-btn')?.addEventListener('click', () => {
      store.exitTimelapse();
    });
  }

  render(reason = 'change') {
    if (store.state.activeView !== 'graph') {
      this._stopForce();
      this.celestial3D.stop();
      return;
    }

    const filtered = store.getFilteredData();
    this._buildDefs();
    this._renderToolbar(filtered);
    this._renderMultiSelectDock();
    this._renderTimelapseDock();

    const layout = store.state.graphLayout;
    const is3D = layout === 'celestial';

    this.svgWrap.classList.toggle('hidden', is3D);
    this.celestialWrap.classList.toggle('hidden', !is3D);

    if (filtered.nodes.length === 0) {
      this._stopForce();
      this.celestial3D.stop();
      this.viewport.innerHTML = '';
      this._renderEmptyOverlay();
      return;
    } else {
      this.container.querySelector('.canvas-empty-overlay')?.remove();
    }

    if (is3D) {
      this._stopForce();
      this.celestial3D.setData(filtered);
      this.celestial3D.start();
      this.zoomReadout.textContent = `${Math.round(this.celestial3D.zoom * 100)}%`;
      return;
    } else {
      this.celestial3D.stop();
    }

    const sig = `${layout}|${store.state.branchGrouping}|${store.state.datasetId}`;
    const shouldAutoFit =
      reason === 'layout' ||
      reason === 'dataset' ||
      reason === 'init' ||
      reason === 'cluster' ||
      reason === 'relayout' ||
      sig !== this.lastRenderSignature;
    this.lastRenderSignature = sig;

    if (layout !== 'force') {
      this._stopForce();
    }

    this.nodeWorldCenters.clear();

    if (layout === 'branch') {
      this._renderBranchLayout(filtered);
      this._renderMinimap();
      if (shouldAutoFit) requestAnimationFrame(() => this.fitToView(reason !== 'init'));
    } else if (layout === 'timeline') {
      this._renderTimelineLayout(filtered);
      this._renderMinimap();
      if (shouldAutoFit) requestAnimationFrame(() => this.fitToView(reason !== 'init'));
    } else if (layout === 'swimlane') {
      this._renderSwimlaneLayout(filtered);
      this._renderMinimap();
      if (shouldAutoFit) requestAnimationFrame(() => this.fitToView(reason !== 'init'));
    } else if (layout === 'force') {
      this._initAndRunForceLayout(filtered, shouldAutoFit || reason === 'relayout');
    }
  }

  _renderEmptyOverlay() {
    if (this.container.querySelector('.canvas-empty-overlay')) return;
    const div = document.createElement('div');
    div.className = 'canvas-empty-overlay empty-state';
    div.style.cssText = 'position:absolute;inset:0;pointer-events:auto;z-index:10;';
    div.innerHTML = `
      <h3>当前星图暂无可见条目</h3>
      <p style="max-width:360px;margin:0;">你可以重置筛选条件、拖动时光机进度轴，或点击下方按钮创建第一颗知识节点。</p>
      <div style="display:flex;gap:10px;margin-top:10px;">
        ${store.hasActiveFilters() ? `<button class="btn" id="empty-reset-btn">重置筛选</button>` : ''}
        <button class="btn btn-primary" id="empty-create-btn">${icon('plus')} 新建条目</button>
      </div>
    `;
    div.querySelector('#empty-reset-btn')?.addEventListener('click', () => store.resetFilters());
    div.querySelector('#empty-create-btn')?.addEventListener('click', () => this.callbacks.onCreateNode?.());
    this.container.appendChild(div);
  }

  /* ========================================================================
     Eagle-Eye Minimap Renderer
     ======================================================================== */
  _renderMinimap() {
    if (store.state.graphLayout === 'celestial' || !store.state.showMinimap) return;
    const b = this.worldBounds;
    const wW = Math.max(100, b.maxX - b.minX);
    const wH = Math.max(100, b.maxY - b.minY);
    const mW = 172;
    const mH = 112;
    const pad = 12;
    const scale = Math.min((mW - pad * 2) / wW, (mH - pad * 2) / wH);
    const offsetX = (mW - wW * scale) / 2;
    const offsetY = (mH - wH * scale) / 2;

    this.minimapScale = { scale, offsetX, offsetY, minX: b.minX, minY: b.minY };
    this.minimapSvg.innerHTML = '';

    const dotsGroup = createSvgEl('g');
    for (const [id, c] of this.nodeWorldCenters.entries()) {
      const tDef = NODE_TYPES[c.type] || NODE_TYPES.paper;
      const mx = offsetX + (c.x - b.minX) * scale;
      const my = offsetY + (c.y - b.minY) * scale;
      const isSel = store.state.selectedNodeId === id;
      dotsGroup.appendChild(
        createSvgEl('circle', {
          cx: mx.toFixed(1),
          cy: my.toFixed(1),
          r: isSel ? 4 : 2.5,
          fill: isSel ? cssVar('--accent') : cssVar(tDef.colorVar),
          opacity: isSel ? 1 : 0.82,
        })
      );
    }
    this.minimapSvg.appendChild(dotsGroup);

    const vpRect = createSvgEl('rect', {
      id: 'minimap-vp-rect',
      rx: 3,
      fill: cssVar('--accent-soft'),
      stroke: cssVar('--accent'),
      'stroke-width': 1.2,
    });
    this.minimapSvg.appendChild(vpRect);
    this._renderMinimapViewportOnly();
  }

  _renderMinimapViewportOnly() {
    const vpRect = this.minimapSvg?.querySelector('#minimap-vp-rect');
    if (!vpRect || !this.minimapScale) return;
    const stageRect = this.svgWrap.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;

    const { scale, offsetX, offsetY, minX, minY } = this.minimapScale;
    const worldLeft = -this.cam.x / this.cam.k;
    const worldTop = -this.cam.y / this.cam.k;
    const inspectorOpen = Boolean(store.state.selectedNodeId) && window.innerWidth > 900;
    const visW = (stageRect.width - (inspectorOpen ? 446 : 0)) / this.cam.k;
    const visH = stageRect.height / this.cam.k;

    const rx = offsetX + (worldLeft - minX) * scale;
    const ry = offsetY + (worldTop - minY) * scale;
    const rw = Math.max(12, visW * scale);
    const rh = Math.max(10, visH * scale);

    vpRect.setAttribute('x', rx.toFixed(1));
    vpRect.setAttribute('y', ry.toFixed(1));
    vpRect.setAttribute('width', rw.toFixed(1));
    vpRect.setAttribute('height', rh.toFixed(1));
  }

  /* ========================================================================
     Shared Editorial ForeignObject Card (Branch / Timeline / Swimlane)
     ======================================================================== */
  _renderRichCardForeignObject(node, x, y, w, h, filtered) {
    const s = store.state;
    const t = NODE_TYPES[node.type] || NODE_TYPES.paper;
    const deg = filtered.degrees.get(node.id) || 0;
    const isSelected = s.selectedNodeId === node.id;
    const isMulti = s.selectedIds.has(node.id);
    const isNova = s.timelapseActive && node.year === s.timelapseYear;
    const { focusId, ancestors, descendants, activeNodeIds } = filtered.lineage;
    const isTracing = Boolean(focusId);
    const isDimmed = isTracing && !activeNodeIds.has(node.id);

    this.nodeWorldCenters.set(node.id, { x: x + w / 2, y: y + h / 2, type: node.type });

    let roleBadge = '';
    if (isTracing) {
      if (node.id === focusId) roleBadge = `<span class="trace-role-badge">焦点</span>`;
      else if (ancestors.has(node.id)) roleBadge = `<span class="trace-role-badge ancestor">溯源</span>`;
      else if (descendants.has(node.id)) roleBadge = `<span class="trace-role-badge descendant">演进</span>`;
    }

    const fo = createSvgEl('foreignObject', {
      x: x.toFixed(1),
      y: y.toFixed(1),
      width: w,
      height: h,
      'data-node-id': node.id,
      'data-cx': (x + w / 2).toFixed(1),
      'data-cy': (y + h / 2).toFixed(1),
    });

    const card = document.createElement('div');
    card.className = [
      'g-card',
      isSelected ? 'selected' : '',
      isMulti ? 'multi-picked' : '',
      isNova ? 'nova-highlight' : '',
      node.keystone ? 'keystone' : '',
      isDimmed ? 'dimmed' : '',
    ]
      .filter(Boolean)
      .join(' ');
    card.style.setProperty('--node-color', `var(${t.colorVar})`);
    card.style.setProperty('--node-soft', `var(${t.softVar})`);

    const impact = filtered.metrics.get(node.id)?.impactScore || 0;

    card.innerHTML = `
      <div class="g-card-top">
        <div class="g-card-meta-left">
          ${statusRingSvg(node.status, `var(${t.colorVar})`)}
          <span class="g-card-type-tag">${t.label}</span>
          ${node.year ? `<span class="g-card-year">${node.year}</span>` : ''}
        </div>
        <div class="g-card-badges">
          ${roleBadge}
          ${isMulti ? `<span class="trace-role-badge descendant">已选</span>` : ''}
          ${node.keystone ? `<span style="color:var(--gold);display:inline-flex;" title="里程碑节点">${icon('starFilled')}</span>` : ''}
        </div>
      </div>
      <div class="g-card-title" title="${escapeHtml(node.title)}">${renderMathText(node.title)}</div>
      <div class="g-card-foot">
        <span class="g-card-author">${escapeHtml(shortAuthor(node.authors))}</span>
        <span class="g-card-badges">
          <span style="font-family:var(--font-mono);font-size:10px;">P${impact}</span>
          ${deg > 0 ? `<span>· ${deg}连</span>` : ''}
        </span>
      </div>
    `;

    card.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (s.linkMode || e.shiftKey) {
        e.stopPropagation();
        e.preventDefault();
        this.linkingState = {
          sourceId: node.id,
          startX: x + w / 2,
          startY: y + h / 2,
          curX: x + w / 2,
          curY: y + h / 2,
          hoverTargetId: null,
        };
        this._renderTempLinkWire();
      }
    });

    card.addEventListener('click', (e) => {
      if (s.linkMode || e.shiftKey) return;
      e.stopPropagation();
      if (e.metaKey || e.ctrlKey) {
        store.toggleMultiSelect(node.id);
      } else {
        store.selectNode(node.id);
      }
    });

    fo.appendChild(card);
    return fo;
  }

  _appendInteractiveEdge(layer, edge, pathD, midX, midY, filtered) {
    const rel = RELATION_TYPES[edge.type] || RELATION_TYPES.related;
    const isTracing = Boolean(filtered.lineage.focusId);
    const isTraced = filtered.lineage.activeEdgeIds.has(edge.id);
    const isSelectedTouch =
      store.state.selectedNodeId &&
      (edge.source === store.state.selectedNodeId || edge.target === store.state.selectedNodeId);

    const color = isTraced ? cssVar('--accent') : cssVar(rel.colorVar);
    const opacity = isTracing ? (isTraced ? 0.96 : 0.12) : isSelectedTouch ? 0.95 : 0.62;
    const strokeW = isTraced ? 2.6 : isSelectedTouch ? 2.2 : 1.65;

    const g = createSvgEl('g', { 'data-edge-id': edge.id });

    const visiblePath = createSvgEl('path', {
      d: pathD,
      class: 'graph-edge-path',
      stroke: color,
      'stroke-width': strokeW,
      'stroke-opacity': opacity,
      'stroke-linecap': 'round',
    });
    if (rel.dash) visiblePath.setAttribute('stroke-dasharray', rel.dash);
    if (rel.directed) {
      visiblePath.setAttribute(
        'marker-end',
        isTraced ? 'url(#arrow-accent)' : `url(#arrow-${rel.id})`
      );
    }
    g.appendChild(visiblePath);

    if (isTraced) {
      g.appendChild(
        createSvgEl('path', {
          d: pathD,
          class: 'graph-edge-pulse',
          stroke: '#fffdf9',
          'stroke-width': 1.8,
          'stroke-opacity': 0.88,
        })
      );
    }

    if ((isTraced || isSelectedTouch) && Number.isFinite(midX) && Number.isFinite(midY)) {
      const pillW = rel.label.length * 11 + 14;
      const pillGroup = createSvgEl('g', { class: 'edge-label-pill' });
      pillGroup.appendChild(
        createSvgEl('rect', {
          x: midX - pillW / 2,
          y: midY - 10,
          width: pillW,
          height: 20,
          rx: 10,
          fill: cssVar('--bg-surface-solid'),
          stroke: color,
          'stroke-width': 1.1,
        })
      );
      const txt = createSvgEl('text', {
        x: midX,
        y: midY + 3.5,
        'text-anchor': 'middle',
        fill: color,
        'font-size': 10.5,
        'font-weight': 600,
      });
      txt.textContent = rel.label;
      pillGroup.appendChild(txt);
      g.appendChild(pillGroup);
    }

    const hit = createSvgEl('path', { d: pathD, class: 'graph-edge-hit' });
    hit.addEventListener('pointerenter', (e) => {
      visiblePath.setAttribute('stroke-width', 3.2);
      visiblePath.setAttribute('stroke-opacity', 1);
      const src = store.getNode(edge.source);
      const tgt = store.getNode(edge.target);
      this._showTooltip(
        e.clientX,
        e.clientY,
        `<div style="font-weight:600;color:${color};margin-bottom:3px;">${rel.label}</div>
         <div style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(src?.shortTitle || src?.title || '')} → ${escapeHtml(tgt?.shortTitle || tgt?.title || '')}</div>
         ${edge.note ? `<div style="margin-top:4px;font-size:11.5px;">${escapeHtml(edge.note)}</div>` : ''}
         <div style="margin-top:5px;font-size:10.5px;color:var(--text-muted);">点击可编辑或移除关系</div>`
      );
    });
    hit.addEventListener('pointermove', (e) => this._moveTooltip(e.clientX, e.clientY));
    hit.addEventListener('pointerleave', () => {
      visiblePath.setAttribute('stroke-width', strokeW);
      visiblePath.setAttribute('stroke-opacity', opacity);
      this._hideTooltip();
    });
    hit.addEventListener('click', (e) => {
      e.stopPropagation();
      this._hideTooltip();
      this.callbacks.onEdgeClick?.(edge, e.clientX, e.clientY);
    });

    g.appendChild(hit);
    layer.appendChild(g);
  }

  /* ========================================================================
     LAYOUT 1: 脉络分支 (Astrolabe Core -> Clusters -> Leaf Cards)
     ======================================================================== */
  _renderBranchLayout(filtered) {
    this.viewport.innerHTML = '';
    const s = store.state;
    const groups = this._buildBranchGroups(filtered);

    if (s.expandedClusters.size === 0 && groups.length > 0) {
      s.expandedClusters.add(groups[0].id);
    }

    const edgeLayer = createSvgEl('g');
    const nodeLayer = createSvgEl('g');
    this.viewport.appendChild(edgeLayer);
    this.viewport.appendChild(nodeLayer);

    const rootX = 120;
    const clusterX = 360;
    const clusterW = 228;
    const clusterH = 74;
    const leafX = 684;
    const leafW = 274;
    const leafH = 104;
    const leafGap = 16;
    const groupGap = 24;

    const blockSpecs = groups.map((g) => {
      const expanded = s.expandedClusters.has(g.id);
      const leavesH = expanded
        ? g.items.length * leafH + Math.max(0, g.items.length - 1) * leafGap
        : 0;
      const blockH = Math.max(clusterH, leavesH);
      return { group: g, expanded, blockH, leavesH };
    });

    const totalH =
      blockSpecs.reduce((sum, b) => sum + b.blockH, 0) +
      Math.max(0, blockSpecs.length - 1) * groupGap;
    const rootY = totalH / 2;

    // Astrolabe Core
    const orbG = createSvgEl('g', { transform: `translate(${rootX}, ${rootY})` });
    orbG.appendChild(
      createSvgEl('circle', { r: 74, fill: cssVar('--orb-glow'), filter: 'url(#soft-glow)' })
    );
    orbG.appendChild(
      createSvgEl('circle', {
        r: 68,
        fill: 'none',
        stroke: cssVar('--orb-ring'),
        'stroke-width': 1.2,
        'stroke-dasharray': '4 5',
      })
    );
    orbG.appendChild(
      createSvgEl('circle', {
        r: 52,
        fill: 'none',
        stroke: cssVar('--orb-ring'),
        'stroke-width': 1,
        opacity: 0.65,
      })
    );

    const orbFo = createSvgEl('foreignObject', { x: -42, y: -42, width: 84, height: 84 });
    orbFo.innerHTML = `
      <div style="width:84px;height:84px;border-radius:50%;background:var(--orb-core);box-shadow:var(--accent-shadow);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fffdf9;user-select:none;">
        <div style="font-family:var(--font-serif);font-size:20px;font-weight:700;line-height:1;">天枢</div>
        <div style="font-family:var(--font-mono);font-size:10px;opacity:0.9;margin-top:3px;">${filtered.nodes.length} · ${filtered.edges.length}</div>
      </div>
    `;
    orbG.appendChild(orbFo);

    const rootTitle = createSvgEl('text', {
      x: 0,
      y: 90,
      'text-anchor': 'middle',
      fill: cssVar('--text-primary'),
      'font-family': 'var(--font-serif)',
      'font-size': 15,
      'font-weight': 700,
    });
    rootTitle.textContent = s.datasetName || '学术知识星图';
    orbG.appendChild(rootTitle);

    const rootSub = createSvgEl('text', {
      x: 0,
      y: 108,
      'text-anchor': 'middle',
      fill: cssVar('--text-muted'),
      'font-size': 11.5,
    });
    rootSub.textContent = `${groups.length} 组脉络 · 点击展开`;
    orbG.appendChild(rootSub);
    nodeLayer.appendChild(orbG);

    const leafCoords = new Map();
    let cursorY = 0;
    let maxRightX = clusterX + clusterW + 40;

    for (const spec of blockSpecs) {
      const { group, expanded, blockH, leavesH } = spec;
      const cy = cursorY + blockH / 2;

      const startX = rootX + 46;
      const endX = clusterX;
      const cpOffset = (endX - startX) * 0.52;
      edgeLayer.appendChild(
        createSvgEl('path', {
          d: `M ${startX} ${rootY} C ${startX + cpOffset} ${rootY}, ${endX - cpOffset} ${cy}, ${endX} ${cy}`,
          fill: 'none',
          stroke: expanded ? cssVar('--accent') : cssVar('--border-strong'),
          'stroke-width': expanded ? 2.4 : 1.5,
          'stroke-opacity': expanded ? 0.9 : 0.65,
        })
      );

      const cfo = createSvgEl('foreignObject', {
        x: clusterX,
        y: cy - clusterH / 2,
        width: clusterW,
        height: clusterH,
        'data-cluster-id': group.id,
      });

      const typeDots = [...new Set(group.items.map((i) => i.type))]
        .map((tp) => `<span style="background:var(${NODE_TYPES[tp]?.colorVar || '--type-paper'})"></span>`)
        .join('');

      const matchCount = s.searchQuery.trim() ? group.items.length : 0;
      const cCard = document.createElement('div');
      cCard.className = `g-cluster-card${expanded ? ' expanded' : ''}`;
      cCard.innerHTML = `
        <div class="cluster-count-badge">${group.items.length}</div>
        <div class="cluster-info">
          <div class="cluster-name">${escapeHtml(group.label)}</div>
          <div class="cluster-sub">
            <span class="cluster-dots">${typeDots}</span>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(group.subtitle)}</span>
          </div>
        </div>
        ${matchCount ? `<span class="cluster-match-pill">${matchCount} 匹配</span>` : ''}
      `;
      cCard.addEventListener('click', (e) => {
        e.stopPropagation();
        store.toggleCluster(group.id);
      });
      cfo.appendChild(cCard);
      nodeLayer.appendChild(cfo);

      if (expanded) {
        maxRightX = Math.max(maxRightX, leafX + leafW + 120);
        let ly = cursorY + (blockH - leavesH) / 2;
        for (const item of group.items) {
          const lcy = ly + leafH / 2;
          const bStartX = clusterX + clusterW;
          const bMid = (bStartX + leafX) / 2;
          edgeLayer.appendChild(
            createSvgEl('path', {
              d: `M ${bStartX} ${cy} C ${bMid} ${cy}, ${bMid} ${lcy}, ${leafX} ${lcy}`,
              fill: 'none',
              stroke: cssVar('--border-strong'),
              'stroke-width': 1.35,
              'stroke-opacity': 0.72,
            })
          );

          const fo = this._renderRichCardForeignObject(item, leafX, ly, leafW, leafH, filtered);
          nodeLayer.appendChild(fo);
          leafCoords.set(item.id, { x: leafX + leafW, y: lcy });
          ly += leafH + leafGap;
        }
      }

      cursorY += blockH + groupGap;
    }

    let arcIndex = 0;
    for (const edge of filtered.edges) {
      const a = leafCoords.get(edge.source);
      const b = leafCoords.get(edge.target);
      if (!a || !b) continue;
      const dist = Math.abs(b.y - a.y);
      const bulge = Math.min(185, 44 + dist * 0.24 + (arcIndex % 3) * 18);
      const cx = Math.max(a.x, b.x) + bulge;
      const pathD = `M ${a.x + 2} ${a.y} C ${cx} ${a.y}, ${cx} ${b.y}, ${b.x + 4} ${b.y}`;
      this._appendInteractiveEdge(
        edgeLayer,
        edge,
        pathD,
        a.x + bulge * 0.76,
        (a.y + b.y) / 2,
        filtered
      );
      maxRightX = Math.max(maxRightX, cx + 30);
      arcIndex++;
    }

    this.worldBounds = {
      minX: rootX - 96,
      minY: Math.min(-24, rootY - 110),
      maxX: maxRightX,
      maxY: Math.max(totalH + 24, rootY + 125),
    };
  }

  _buildBranchGroups(filtered) {
    const mode = store.state.branchGrouping;
    if (mode === 'thread') return computeThreads(filtered.nodes, filtered.edges);
    if (mode === 'type') {
      return Object.values(NODE_TYPES)
        .map((t) => ({
          id: `type-${t.id}`,
          label: t.label,
          subtitle: t.en,
          items: filtered.nodes
            .filter((n) => n.type === t.id)
            .sort((a, b) => (a.year || 0) - (b.year || 0)),
        }))
        .filter((g) => g.items.length > 0);
    }
    if (mode === 'status') {
      return Object.values(READING_STATES)
        .map((st) => {
          const items = filtered.nodes
            .filter((n) => n.status === st.id)
            .sort((a, b) => (b.year || 0) - (a.year || 0));
          return { id: `status-${st.id}`, label: st.label, subtitle: `${items.length} 个条目`, items };
        })
        .filter((g) => g.items.length > 0);
    }
    const buckets = new Map();
    for (const n of filtered.nodes) {
      const y = n.year || 2020;
      const dec = Math.floor(y / 5) * 5;
      const key = `${dec}-${dec + 4}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(n);
    }
    return [...buckets.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, items]) => ({
        id: `dec-${key}`,
        label: `${key.split('-')[0]}–${key.split('-')[1]}`,
        subtitle: `共 ${items.length} 个条目`,
        items: items.sort((a, b) => (a.year || 0) - (b.year || 0)),
      }));
  }

  /* ========================================================================
     LAYOUT 2: 演化时间轴 (Chronology with Era Columns)
     ======================================================================== */
  _renderTimelineLayout(filtered) {
    this.viewport.innerHTML = '';
    const bgLayer = createSvgEl('g');
    const edgeLayer = createSvgEl('g');
    const nodeLayer = createSvgEl('g');
    this.viewport.appendChild(bgLayer);
    this.viewport.appendChild(edgeLayer);
    this.viewport.appendChild(nodeLayer);

    const byYear = new Map();
    for (const n of filtered.nodes) {
      const y = n.year || new Date().getFullYear();
      if (!byYear.has(y)) byYear.set(y, []);
      byYear.get(y).push(n);
    }
    const years = [...byYear.keys()].sort((a, b) => a - b);

    const colW = 304;
    const cardW = 258;
    const cardH = 104;
    const rowGap = 24;
    const topHeaderY = 66;
    const startCardsY = 112;

    const maxStack = Math.max(1, ...years.map((y) => byYear.get(y).length));
    const totalH = startCardsY + maxStack * (cardH + rowGap) + 60;
    const coords = new Map();

    bgLayer.appendChild(
      createSvgEl('line', {
        x1: 20,
        y1: topHeaderY + 14,
        x2: years.length * colW + 20,
        y2: topHeaderY + 14,
        stroke: cssVar('--border-default'),
        'stroke-width': 1.5,
      })
    );

    years.forEach((yr, idx) => {
      const colLeft = idx * colW + 24;
      const colCenter = colLeft + colW / 2;
      const items = byYear.get(yr);
      const isCurrentNova = store.state.timelapseActive && yr === store.state.timelapseYear;

      bgLayer.appendChild(
        createSvgEl('rect', {
          x: colLeft,
          y: 26,
          width: colW - 8,
          height: totalH - 26,
          rx: 18,
          fill: isCurrentNova
            ? cssVar('--accent-soft')
            : idx % 2 === 0
              ? cssVar('--era-band')
              : cssVar('--era-band-alt'),
        })
      );

      bgLayer.appendChild(
        createSvgEl('line', {
          x1: colCenter,
          y1: topHeaderY + 26,
          x2: colCenter,
          y2: totalH - 12,
          stroke: cssVar('--border-subtle'),
          'stroke-width': 1.2,
          'stroke-dasharray': '4 5',
        })
      );

      const pillW = 76;
      bgLayer.appendChild(
        createSvgEl('rect', {
          x: colCenter - pillW / 2,
          y: topHeaderY,
          width: pillW,
          height: 28,
          rx: 14,
          fill: isCurrentNova ? cssVar('--accent') : cssVar('--bg-surface-solid'),
          stroke: isCurrentNova ? cssVar('--accent') : cssVar('--border-default'),
          'stroke-width': 1.2,
        })
      );
      const yrTxt = createSvgEl('text', {
        x: colCenter,
        y: topHeaderY + 18.5,
        'text-anchor': 'middle',
        fill: isCurrentNova ? '#fffdf9' : cssVar('--text-primary'),
        'font-family': 'var(--font-mono)',
        'font-size': 12.5,
        'font-weight': 600,
      });
      yrTxt.textContent = String(yr);
      bgLayer.appendChild(yrTxt);

      const colStackH = items.length * cardH + Math.max(0, items.length - 1) * rowGap;
      const availStackH = maxStack * (cardH + rowGap) - rowGap;
      let y = startCardsY + (availStackH - colStackH) / 2;

      for (const item of items) {
        const cardX = colCenter - cardW / 2;
        const fo = this._renderRichCardForeignObject(item, cardX, y, cardW, cardH, filtered);
        nodeLayer.appendChild(fo);
        coords.set(item.id, {
          left: cardX,
          right: cardX + cardW,
          cx: colCenter,
          cy: y + cardH / 2,
        });
        y += cardH + rowGap;
      }
    });

    for (const edge of filtered.edges) {
      const a = coords.get(edge.source);
      const b = coords.get(edge.target);
      if (!a || !b) continue;

      let pathD = '';
      let midX = 0;
      let midY = 0;

      if (Math.abs(a.cx - b.cx) < 10) {
        const sideX = a.right + 36;
        pathD = `M ${a.right + 2} ${a.cy} C ${sideX} ${a.cy}, ${sideX} ${b.cy}, ${b.right + 4} ${b.cy}`;
        midX = sideX - 4;
        midY = (a.cy + b.cy) / 2;
      } else {
        const goingLeft = b.cx < a.cx;
        const sx = goingLeft ? a.left - 2 : a.right + 2;
        const tx = goingLeft ? b.right + 4 : b.left - 4;
        const dx = Math.abs(tx - sx);
        const curveLift = Math.abs(a.cy - b.cy) < 20 ? -Math.min(58, 22 + dx * 0.08) : 0;
        const c1x = sx + (goingLeft ? -dx * 0.42 : dx * 0.42);
        const c2x = tx + (goingLeft ? dx * 0.42 : -dx * 0.42);
        pathD = `M ${sx} ${a.cy} C ${c1x} ${a.cy + curveLift}, ${c2x} ${b.cy + curveLift}, ${tx} ${b.cy}`;
        midX = (sx + tx) / 2;
        midY = (a.cy + b.cy) / 2 + curveLift * 0.72;
      }

      this._appendInteractiveEdge(edgeLayer, edge, pathD, midX, midY, filtered);
    }

    this.worldBounds = {
      minX: 0,
      minY: 10,
      maxX: years.length * colW + 48,
      maxY: totalH + 24,
    };
  }

  /* ========================================================================
     LAYOUT 3: 泳道矩阵 (Horizontal Research Lineage Swimlanes)
     ======================================================================== */
  _renderSwimlaneLayout(filtered) {
    this.viewport.innerHTML = '';
    const bgLayer = createSvgEl('g');
    const edgeLayer = createSvgEl('g');
    const nodeLayer = createSvgEl('g');
    this.viewport.appendChild(bgLayer);
    this.viewport.appendChild(edgeLayer);
    this.viewport.appendChild(nodeLayer);

    const threads = computeThreads(filtered.nodes, filtered.edges);
    const lanePadX = 26;
    const laneHeaderW = 188;
    const cardW = 254;
    const cardH = 104;
    const colGap = 44;
    const rowGap = 28;
    const laneGap = 26;
    const maxColsPerRow = 4;

    let cursorY = 24;
    let maxRight = 820;
    const coords = new Map();

    for (const thread of threads) {
      const items = thread.items;
      const rows = Math.ceil(items.length / maxColsPerRow);
      const cols = Math.min(items.length, maxColsPerRow);
      const laneW = laneHeaderW + lanePadX * 2 + cols * cardW + Math.max(0, cols - 1) * colGap;
      const laneH = 40 + rows * cardH + Math.max(0, rows - 1) * rowGap + 30;
      maxRight = Math.max(maxRight, laneW + 40);

      bgLayer.appendChild(
        createSvgEl('rect', {
          x: 20,
          y: cursorY,
          width: laneW,
          height: laneH,
          rx: 20,
          fill: cssVar('--bg-surface'),
          stroke: cssVar('--border-subtle'),
          'stroke-width': 1.2,
        })
      );

      const headerFo = createSvgEl('foreignObject', {
        x: 34,
        y: cursorY + 18,
        width: laneHeaderW - 16,
        height: laneH - 36,
      });
      headerFo.innerHTML = `
        <div style="display:flex;flex-direction:column;justify-content:center;height:100%;padding-right:12px;border-right:1px dashed var(--border-default);">
          <div style="font-family:var(--font-serif);font-size:17px;font-weight:700;color:var(--text-primary);">${escapeHtml(thread.label)}</div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;line-height:1.4;">${escapeHtml(thread.subtitle)}</div>
          <div style="font-family:var(--font-mono);font-size:11px;color:var(--accent);margin-top:8px;">${items.length} 个条目</div>
        </div>
      `;
      bgLayer.appendChild(headerFo);

      items.forEach((item, idx) => {
        const r = Math.floor(idx / maxColsPerRow);
        const c = idx % maxColsPerRow;
        const x = 20 + laneHeaderW + lanePadX + c * (cardW + colGap);
        const y = cursorY + 34 + r * (cardH + rowGap);
        const fo = this._renderRichCardForeignObject(item, x, y, cardW, cardH, filtered);
        nodeLayer.appendChild(fo);
        coords.set(item.id, {
          cx: x + cardW / 2,
          cy: y + cardH / 2,
          top: y,
          bottom: y + cardH,
        });
      });

      cursorY += laneH + laneGap;
    }

    for (const edge of filtered.edges) {
      const a = coords.get(edge.source);
      const b = coords.get(edge.target);
      if (!a || !b) continue;
      const sameRow = Math.abs(a.cy - b.cy) < 16;
      let pathD = '';
      let midX = (a.cx + b.cx) / 2;
      let midY = (a.cy + b.cy) / 2;

      if (sameRow) {
        const lift = -26 - Math.min(48, Math.abs(a.cx - b.cx) * 0.08);
        pathD = `M ${a.cx} ${a.top - 2} C ${a.cx} ${a.top + lift}, ${b.cx} ${b.top + lift}, ${b.cx} ${b.top - 4}`;
        midY = a.top + lift * 0.74;
      } else {
        const sx = a.cx;
        const sy = b.cy > a.cy ? a.bottom + 2 : a.top - 2;
        const tx = b.cx;
        const ty = b.cy > a.cy ? b.top - 4 : b.bottom + 4;
        const my = (sy + ty) / 2;
        pathD = `M ${sx} ${sy} C ${sx} ${my}, ${tx} ${my}, ${tx} ${ty}`;
        midY = my;
      }
      this._appendInteractiveEdge(edgeLayer, edge, pathD, midX, midY, filtered);
    }

    this.worldBounds = { minX: 0, minY: 0, maxX: maxRight, maxY: cursorY + 20 };
  }

  /* ========================================================================
     LAYOUT 4: 星图力导向 (Physics Constellation + Thread Nebula Hulls)
     ======================================================================== */
  _initAndRunForceLayout(filtered, resetSimulation = false) {
    this._stopForce();
    this.forceFiltered = filtered;

    const savedPos = store.state.nodePositions || {};
    const visibleIds = new Set(filtered.nodes.map((n) => n.id));
    for (const key of this.forceNodes.keys()) {
      if (!visibleIds.has(key)) this.forceNodes.delete(key);
    }

    const total = filtered.nodes.length;
    filtered.nodes.forEach((n, idx) => {
      const existing = this.forceNodes.get(n.id);
      const persisted = savedPos[n.id];
      if (!resetSimulation && existing) return;
      if (persisted && !resetSimulation) {
        this.forceNodes.set(n.id, {
          x: persisted.x,
          y: persisted.y,
          vx: 0,
          vy: 0,
          pinned: Boolean(persisted.pinned),
        });
      } else {
        const angle = (idx / Math.max(1, total)) * Math.PI * 2;
        const radius = 155 + (idx % 3) * 68;
        this.forceNodes.set(n.id, {
          x: 420 + Math.cos(angle) * radius,
          y: 300 + Math.sin(angle) * radius,
          vx: 0,
          vy: 0,
          pinned: false,
        });
      }
    });

    if (resetSimulation) {
      for (let i = 0; i < 95; i++) {
        this._stepForcePhysics(0.45 * (1 - i / 110));
      }
    }

    this.forceAlpha = resetSimulation ? 0.25 : 0.08;
    this._renderForceFrame();
    this._updateForceBounds();
    this._renderMinimap();
    if (resetSimulation) {
      requestAnimationFrame(() => this.fitToView(true));
    }

    const tick = () => {
      if (store.state.activeView !== 'graph' || store.state.graphLayout !== 'force') {
        this._stopForce();
        return;
      }
      if (this.forceAlpha > 0.008) {
        this._stepForcePhysics(this.forceAlpha);
        this.forceAlpha *= 0.94;
        this._renderForceFrame();
        this.forceRaf = requestAnimationFrame(tick);
      } else {
        this.forceRaf = null;
        this._updateForceBounds();
        this._renderMinimap();
      }
    };
    this.forceRaf = requestAnimationFrame(tick);
  }

  _stepForcePhysics(alpha) {
    const nodes = this.forceFiltered?.nodes || [];
    const edges = this.forceFiltered?.edges || [];
    const list = nodes
      .map((n) => ({ id: n.id, body: this.forceNodes.get(n.id) }))
      .filter((x) => x.body);

    const repulsion = 35000;
    const springLen = 190;
    const springK = 0.036;
    const centerGravity = 0.012;
    const cx = 420;
    const cy = 300;

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i].body;
        const b = list[j].body;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist2 = dx * dx + dy * dy;
        if (dist2 < 16) {
          dx = (Math.random() - 0.5) * 6;
          dy = (Math.random() - 0.5) * 6;
          dist2 = 36;
        }
        const dist = Math.sqrt(dist2);
        const force = (repulsion / dist2) * alpha;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        if (!a.pinned) {
          a.vx -= fx;
          a.vy -= fy;
        }
        if (!b.pinned) {
          b.vx += fx;
          b.vy += fy;
        }
      }
    }

    for (const e of edges) {
      const a = this.forceNodes.get(e.source);
      const b = this.forceNodes.get(e.target);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const delta = (dist - springLen) * springK * alpha;
      const fx = (dx / dist) * delta;
      const fy = (dy / dist) * delta;
      if (!a.pinned) {
        a.vx += fx;
        a.vy += fy;
      }
      if (!b.pinned) {
        b.vx -= fx;
        b.vy -= fy;
      }
    }

    for (const { body } of list) {
      if (body.pinned) continue;
      body.vx += (cx - body.x) * centerGravity * alpha;
      body.vy += (cy - body.y) * centerGravity * alpha;
      body.vx *= 0.82;
      body.vy *= 0.82;
      body.x += Math.max(-28, Math.min(28, body.vx));
      body.y += Math.max(-28, Math.min(28, body.vy));
    }
  }

  _updateForceBounds() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of this.forceNodes.values()) {
      minX = Math.min(minX, p.x - 115);
      maxX = Math.max(maxX, p.x + 115);
      minY = Math.min(minY, p.y - 75);
      maxY = Math.max(maxY, p.y + 85);
    }
    if (Number.isFinite(minX)) {
      this.worldBounds = { minX, minY, maxX, maxY };
    }
  }

  _renderForceFrame() {
    const filtered = this.forceFiltered;
    if (!filtered) return;
    this.viewport.innerHTML = '';
    this.nodeWorldCenters.clear();

    const nebulaLayer = createSvgEl('g');
    const edgeLayer = createSvgEl('g');
    const nodeLayer = createSvgEl('g');
    this.viewport.appendChild(nebulaLayer);
    this.viewport.appendChild(edgeLayer);
    this.viewport.appendChild(nodeLayer);

    // Semantic Thread Nebula Hulls
    if (store.state.showNebula) {
      const threads = computeThreads(filtered.nodes, filtered.edges).filter((th) => th.isThread);
      const hullTints = ['--type-paper', '--type-concept', '--type-method', '--accent'];
      threads.forEach((th, idx) => {
        const pts = th.items
          .map((item) => this.forceNodes.get(item.id))
          .filter(Boolean);
        if (pts.length < 2) return;
        const pathD = smoothPaddedHullPath(pts, 58);
        const col = cssVar(hullTints[idx % hullTints.length]);
        nebulaLayer.appendChild(
          createSvgEl('path', {
            d: pathD,
            class: 'nebula-hull',
            fill: col,
            'fill-opacity': 0.055,
            stroke: col,
            'stroke-opacity': 0.2,
            'stroke-width': 1.2,
            'stroke-dasharray': '5 5',
          })
        );
        const topPt = pts.reduce((best, p) => (p.y < best.y ? p : best), pts[0]);
        const lbl = createSvgEl('text', {
          x: topPt.x.toFixed(1),
          y: (topPt.y - 44).toFixed(1),
          'text-anchor': 'middle',
          fill: col,
          class: 'nebula-label',
        });
        lbl.textContent = `${th.label} · ${th.subtitle.split('·')[0].trim()}`;
        nebulaLayer.appendChild(lbl);
      });
    }

    // Edges
    for (const edge of filtered.edges) {
      const a = this.forceNodes.get(edge.source);
      const b = this.forceNodes.get(edge.target);
      if (!a || !b) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const pad = 26;
      const sx = a.x + (dx / dist) * pad;
      const sy = a.y + (dy / dist) * pad;
      const tx = b.x - (dx / dist) * (pad + 4);
      const ty = b.y - (dy / dist) * (pad + 4);

      const nx = -dy / dist;
      const ny = dx / dist;
      const bend = Math.min(34, dist * 0.12);
      const qx = (sx + tx) / 2 + nx * bend;
      const qy = (sy + ty) / 2 + ny * bend;

      const pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
      this._appendInteractiveEdge(edgeLayer, edge, pathD, qx, qy, filtered);
    }

    const s = store.state;
    const isTracing = Boolean(filtered.lineage.focusId);

    for (const node of filtered.nodes) {
      const pos = this.forceNodes.get(node.id);
      if (!pos) continue;
      this.nodeWorldCenters.set(node.id, { x: pos.x, y: pos.y, type: node.type });

      const t = NODE_TYPES[node.type] || NODE_TYPES.paper;
      const color = cssVar(t.colorVar);
      const bgSolid = cssVar('--bg-surface-solid');
      const isSelected = s.selectedNodeId === node.id;
      const isMulti = s.selectedIds.has(node.id);
      const isNova = s.timelapseActive && node.year === s.timelapseYear;
      const isDimmed = isTracing && !filtered.lineage.activeNodeIds.has(node.id);
      const deg = filtered.degrees.get(node.id) || 0;
      const r = Math.min(24, 15 + deg * 1.4 + (node.keystone ? 3 : 0));

      const g = createSvgEl('g', {
        transform: `translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`,
        'data-node-id': node.id,
        'data-cx': pos.x.toFixed(1),
        'data-cy': pos.y.toFixed(1),
        style: `cursor:pointer;opacity:${isDimmed ? 0.16 : 1};transition:opacity 200ms;`,
      });

      if (isNova) {
        g.appendChild(createSvgEl('circle', { r: r + 15, class: 'nova-birth-ring' }));
      }

      if (isSelected || node.keystone || isMulti) {
        g.appendChild(
          createSvgEl('circle', {
            r: r + (isSelected ? 9 : 6),
            fill: isSelected
              ? cssVar('--accent-soft')
              : isMulti
                ? cssVar('--type-concept-soft')
                : cssVar('--gold-soft'),
            stroke: isSelected
              ? cssVar('--accent')
              : isMulti
                ? cssVar('--type-concept')
                : cssVar('--gold'),
            'stroke-width': isSelected || isMulti ? 2 : 1.3,
            'stroke-dasharray': node.keystone && !isSelected && !isMulti ? '3 3' : '',
          })
        );
      }

      if (node.status === 'deep') {
        g.appendChild(
          createSvgEl('circle', {
            r: r + 4.5,
            fill: 'none',
            stroke: color,
            'stroke-width': 1.4,
            opacity: 0.55,
          })
        );
      }

      const fillCol = node.status === 'unread' ? bgSolid : color;
      const strokeW = node.status === 'unread' ? 2.8 : 2;

      if (t.shape === 'diamond') {
        const d = r * 1.12;
        g.appendChild(
          createSvgEl('polygon', {
            points: `0,${-d} ${d},0 0,${d} ${-d},0`,
            fill: fillCol,
            stroke: color,
            'stroke-width': strokeW,
          })
        );
      } else if (t.shape === 'hex') {
        const pts = [];
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k - Math.PI / 6;
          pts.push(
            `${(Math.cos(ang) * r * 1.08).toFixed(1)},${(Math.sin(ang) * r * 1.08).toFixed(1)}`
          );
        }
        g.appendChild(
          createSvgEl('polygon', {
            points: pts.join(' '),
            fill: fillCol,
            stroke: color,
            'stroke-width': strokeW,
          })
        );
      } else if (t.shape === 'ring') {
        g.appendChild(
          createSvgEl('circle', { r, fill: bgSolid, stroke: color, 'stroke-width': 3.2 })
        );
        const qMark = createSvgEl('text', {
          y: 4.5,
          'text-anchor': 'middle',
          fill: color,
          'font-family': 'var(--font-serif)',
          'font-size': 13,
          'font-weight': 700,
        });
        qMark.textContent = '?';
        g.appendChild(qMark);
      } else {
        g.appendChild(
          createSvgEl('circle', { r, fill: fillCol, stroke: color, 'stroke-width': strokeW })
        );
      }

      if (t.shape !== 'ring' && node.year) {
        const yTxt = createSvgEl('text', {
          y: 3.5,
          'text-anchor': 'middle',
          fill: node.status === 'unread' ? color : '#fffdf9',
          'font-family': 'var(--font-mono)',
          'font-size': 9.5,
          'font-weight': 600,
          style: 'pointer-events:none;',
        });
        yTxt.textContent = String(node.year).slice(-2);
        g.appendChild(yTxt);
      }

      if (s.showLabels || isSelected || isNova) {
        const label =
          node.shortTitle || (node.title.length > 26 ? `${node.title.slice(0, 26)}…` : node.title);
        const txt = createSvgEl('text', {
          y: r + 18,
          'text-anchor': 'middle',
          fill: cssVar('--text-primary'),
          'font-family': 'var(--font-sans)',
          'font-size': 12,
          'font-weight': isSelected || node.keystone ? 600 : 500,
          style:
            'pointer-events:none;paint-order:stroke;stroke:var(--bg-canvas);stroke-width:4px;stroke-linejoin:round;',
        });
        txt.textContent = label;
        g.appendChild(txt);
      }

      g.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        if (s.linkMode || e.shiftKey) {
          this.linkingState = {
            sourceId: node.id,
            startX: pos.x,
            startY: pos.y,
            curX: pos.x,
            curY: pos.y,
            hoverTargetId: null,
          };
          this._renderTempLinkWire();
        } else {
          this.draggingNode = { id: node.id, moved: false };
        }
      });

      g.addEventListener('click', (e) => {
        if (s.linkMode || e.shiftKey) return;
        e.stopPropagation();
        if (e.metaKey || e.ctrlKey) {
          store.toggleMultiSelect(node.id);
        } else {
          store.selectNode(node.id);
        }
      });

      g.addEventListener('pointerenter', (e) => {
        if (this.draggingNode || this.linkingState) return;
        const imp = filtered.metrics.get(node.id)?.impactScore || 0;
        this._showTooltip(
          e.clientX,
          e.clientY,
          `<div style="font-family:var(--font-serif);font-weight:700;font-size:13.5px;margin-bottom:3px;">${escapeHtml(node.title)}</div>
           <div style="font-size:11.5px;color:var(--text-muted);">${t.label} · ${node.year || '—'} · 基石指数 P${imp}</div>`
        );
      });
      g.addEventListener('pointermove', (e) => this._moveTooltip(e.clientX, e.clientY));
      g.addEventListener('pointerleave', () => this._hideTooltip());

      nodeLayer.appendChild(g);
    }

    if (this.marqueeState) this._renderMarqueeRect();
  }

  _stopForce() {
    if (this.forceRaf) {
      cancelAnimationFrame(this.forceRaf);
      this.forceRaf = null;
    }
  }

  _renderMarqueeRect() {
    this.viewport.querySelector('#marquee-rect')?.remove();
    if (!this.marqueeState) return;
    const { startX, startY, curX, curY } = this.marqueeState;
    const rect = createSvgEl('rect', {
      id: 'marquee-rect',
      class: 'marquee-rect',
      x: Math.min(startX, curX).toFixed(1),
      y: Math.min(startY, curY).toFixed(1),
      width: Math.abs(curX - startX).toFixed(1),
      height: Math.abs(curY - startY).toFixed(1),
      rx: 6,
    });
    this.viewport.appendChild(rect);
  }

  _renderTempLinkWire() {
    this._removeTempLinkWire();
    if (!this.linkingState) return;
    const { startX, startY, curX, curY } = this.linkingState;
    const wire = createSvgEl('path', {
      id: 'temp-link-wire',
      d: `M ${startX} ${startY} Q ${(startX + curX) / 2} ${Math.min(startY, curY) - 24}, ${curX} ${curY}`,
      fill: 'none',
      stroke: cssVar('--accent'),
      'stroke-width': 2.5,
      'stroke-dasharray': '7 5',
      'marker-end': 'url(#arrow-accent)',
      style: 'pointer-events:none;',
    });
    this.viewport.appendChild(wire);
  }

  _removeTempLinkWire() {
    this.viewport.querySelector('#temp-link-wire')?.remove();
  }

  _showTooltip(x, y, html) {
    if (!this.tooltipEl) {
      this.tooltipEl = document.createElement('div');
      this.tooltipEl.className = 'canvas-tooltip';
      document.body.appendChild(this.tooltipEl);
    }
    this.tooltipEl.innerHTML = html;
    this.tooltipEl.style.display = 'block';
    this._moveTooltip(x, y);
  }

  _moveTooltip(x, y) {
    if (!this.tooltipEl) return;
    const pad = 14;
    const left = Math.min(window.innerWidth - 310, x + pad);
    const top = Math.min(window.innerHeight - 120, y + pad);
    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  _hideTooltip() {
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
  }
}
