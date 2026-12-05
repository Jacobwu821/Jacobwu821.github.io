/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — 60fps 3D Celestial Armillary Sphere Engine
   "浑天星盘 3D": Classical Chinese Astronomical Armillary Rings (赤道/黄道/子午环),
   3D Spherical Thread Constellations, Great-Circle Photon Streams, Smooth Fly-To,
   Shift+Drag 3D Relation Linking, Lineage Spotlight & Time-Lapse Nova Waves!
   ========================================================================== */

import { NODE_TYPES, READING_STATES, RELATION_TYPES } from '../constants.js';
import { store } from '../store.js';
import { computeThreads } from '../utils/graph-analysis.js';
import { escapeHtml } from '../utils/math.js';

function cssVar(name, fallback = '#888') {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export class Celestial3DEngine {
  constructor(wrapEl, callbacks) {
    this.wrapEl = wrapEl;
    this.callbacks = callbacks; // { onOpenLinkPopover, onEdgeClick, showTooltip, moveTooltip, hideTooltip }

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'celestial-canvas';
    this.wrapEl.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');

    // 3D Camera & Rotation Euler Angles
    this.rotY = -0.45;
    this.rotX = 0.28;
    this.velY = 0;
    this.velX = 0;
    this.targetRot = null; // { rotX, rotY } for smooth fly-to
    this.zoom = 1.0;

    // Data & 3D Coordinates Map: nodeId -> { x, y, z, node, r }
    this.filtered = null;
    this.nodes3D = new Map();
    this.projected = new Map(); // nodeId -> { sx, sy, sz, scale, r }

    // Pointer Interaction State
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0 };
    this.hoveredNodeId = null;
    this.linking = null; // { sourceId, curX, curY, hoverTargetId }
    this.rafId = null;
    this.active = false;

    this._bindEvents();
  }

  setData(filtered) {
    this.filtered = filtered;
    this._computeSphericalLayout(filtered);
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.resize();
    const loop = (ts) => {
      if (!this.active) return;
      this._step(ts);
      this._draw(ts);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resize() {
    const rect = this.wrapEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  zoomBy(factor) {
    this.zoom = Math.max(0.52, Math.min(2.35, this.zoom * factor));
  }

  resetCamera() {
    this.targetRot = { rotX: 0.26, rotY: -0.45 };
    this.zoom = 1.0;
  }

  flyToNode(nodeId) {
    const p = this.nodes3D.get(nodeId);
    if (!p) return;
    // Solve yaw (rotY) and pitch (rotX) so point (p.x, p.y, p.z) rotates to front (+Z)
    const targetYaw = -Math.atan2(p.x, p.z);
    const xzLen = Math.hypot(p.x, p.z);
    const targetPitch = Math.max(-1.1, Math.min(1.1, Math.atan2(p.y, xzLen)));
    this.targetRot = { rotX: targetPitch, rotY: targetYaw };
  }

  _computeSphericalLayout(filtered) {
    this.nodes3D.clear();
    if (!filtered || !filtered.nodes.length) return;

    const threads = computeThreads(filtered.nodes, filtered.edges);
    const R = 232;
    const years = filtered.nodes.map((n) => n.year).filter((y) => Number.isFinite(y));
    const minY = years.length ? Math.min(...years) : 2000;
    const maxY = years.length ? Math.max(...years) : 2026;
    const yearSpan = Math.max(1, maxY - minY);

    const totalGroups = Math.max(1, threads.length);
    threads.forEach((th, gIdx) => {
      const sectorBase = (gIdx / totalGroups) * Math.PI * 2;
      const sectorWidth = (Math.PI * 2) / totalGroups;

      th.items.forEach((node, idx) => {
        // Latitude: older foundational papers near upper hemisphere, newer frontier works sweeping toward lower/equatorial bands
        const normY = Number.isFinite(node.year) ? (node.year - minY) / yearSpan : 0.5;
        const phi = -0.92 + normY * 1.84; // [-0.92 rad, +0.92 rad]
        // Longitude: golden-ratio offset inside thread's celestial sector so same-year items never overlap
        const localOffset = ((idx * 0.618034) % 1) * 0.72 + 0.14;
        const theta = sectorBase + localOffset * sectorWidth;

        // Slight radial stratification: keystones & concepts sit on prominent outer/inner shells
        const rShell = node.keystone ? R * 1.04 : node.type === 'concept' ? R * 0.84 : R;

        const cosPhi = Math.cos(phi);
        const x = rShell * cosPhi * Math.sin(theta);
        const y = rShell * Math.sin(phi);
        const z = rShell * cosPhi * Math.cos(theta);

        const deg = filtered.degrees.get(node.id) || 0;
        const baseRadius = Math.min(16, 8.5 + deg * 1.05 + (node.keystone ? 2.5 : 0));

        this.nodes3D.set(node.id, { x, y, z, node, baseRadius, threadIdx: gIdx });
      });
    });
  }

  _projectPoint(x, y, z) {
    // Rotate around Y (yaw), then around X (pitch)
    const cosY = Math.cos(this.rotY);
    const sinY = Math.sin(this.rotY);
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;

    const cosX = Math.cos(this.rotX);
    const sinX = Math.sin(this.rotX);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const fov = 680;
    const camDist = 660 / this.zoom;
    const depth = Math.max(80, camDist - z2);
    const scale = fov / depth;

    // Respect docked right inspector so 3D globe centers cleanly in visible left space!
    const inspectorOpen = Boolean(store.state.selectedNodeId) && this.width > 920;
    const cx = (this.width - (inspectorOpen ? 420 : 0)) * 0.5;
    const cy = this.height * 0.51;

    return {
      sx: cx + x1 * scale,
      sy: cy + y2 * scale,
      sz: z2,
      scale,
    };
  }

  _step() {
    if (this.targetRot) {
      // Shortest angular diff for yaw
      let dy = this.targetRot.rotY - this.rotY;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      const dx = this.targetRot.rotX - this.rotX;
      this.rotY += dy * 0.11;
      this.rotX += dx * 0.11;
      if (Math.abs(dy) < 0.003 && Math.abs(dx) < 0.003) {
        this.targetRot = null;
      }
      return;
    }

    if (!this.isDragging) {
      if (Math.abs(this.velX) > 0.0001 || Math.abs(this.velY) > 0.0001) {
        this.rotY += this.velY;
        this.rotX = Math.max(-1.28, Math.min(1.28, this.rotX + this.velX));
        this.velY *= 0.92;
        this.velX *= 0.92;
      } else if (store.state.celestialAutoRotate && !this.hoveredNodeId && !this.linking) {
        this.rotY += 0.0026;
      }
    }
  }

  _drawArmillaryRing(radius, tiltX, tiltZ, color, dashed = false, drawTicks = false) {
    const ctx = this.ctx;
    const steps = 84;
    const cosTx = Math.cos(tiltX);
    const sinTx = Math.sin(tiltX);
    const cosTz = Math.cos(tiltZ);
    const sinTz = Math.sin(tiltZ);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.15;
    if (dashed) ctx.setLineDash([4, 6]);

    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      let rx = Math.cos(a) * radius;
      let ry = 0;
      let rz = Math.sin(a) * radius;

      // Apply ring tilts
      const y1 = ry * cosTx - rz * sinTx;
      const z1 = ry * sinTx + rz * cosTx;
      const x2 = rx * cosTz - y1 * sinTz;
      const y2 = rx * sinTz + y1 * cosTz;

      const p = this._projectPoint(x2, y2, z1);
      if (i === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    if (drawTicks) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const rIn = radius * (k % 6 === 0 ? 0.955 : 0.975);
        const rOut = radius * 1.015;
        const p1 = this._projectPoint(
          Math.cos(a) * rIn,
          -Math.sin(a) * rIn * sinTx,
          Math.sin(a) * rIn * cosTx
        );
        const p2 = this._projectPoint(
          Math.cos(a) * rOut,
          -Math.sin(a) * rOut * sinTx,
          Math.sin(a) * rOut * cosTx
        );
        ctx.globalAlpha = p1.sz > 0 ? 0.55 : 0.2;
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _draw(ts) {
    const ctx = this.ctx;
    if (!ctx || !this.width || !this.height) return;
    ctx.clearRect(0, 0, this.width, this.height);
    if (!this.filtered) return;

    const s = store.state;
    const accent = cssVar('--accent', '#c85a32');
    const gold = cssVar('--gold', '#c68b2c');
    const borderStrong = cssVar('--border-strong', 'rgba(120,105,85,0.35)');
    const textPrimary = cssVar('--text-primary', '#1e1a16');
    const bgCanvas = cssVar('--bg-canvas', '#faf7f2');
    const bgSolid = cssVar('--bg-surface-solid', '#fffdf9');

    // Center subtle celestial core glow
    const centerP = this._projectPoint(0, 0, 0);
    const coreGrad = ctx.createRadialGradient(
      centerP.sx,
      centerP.sy,
      8,
      centerP.sx,
      centerP.sy,
      250 * this.zoom
    );
    coreGrad.addColorStop(0, cssVar('--orb-glow', 'rgba(200,90,50,0.18)'));
    coreGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(centerP.sx, centerP.sy, 250 * this.zoom, 0, Math.PI * 2);
    ctx.fill();

    // Classical 3D Armillary Rings (赤道环, 黄道环, 子午环)
    this._drawArmillaryRing(244, 0, 0, borderStrong, false, true);
    this._drawArmillaryRing(256, 0.41, 0.18, cssVar('--gold-border', 'rgba(198,139,44,0.35)'), true, false);
    this._drawArmillaryRing(238, Math.PI / 2, 0, cssVar('--border-default', 'rgba(120,105,85,0.2)'), true, false);

    // Project all 3D nodes
    this.projected.clear();
    const renderList = [];
    for (const [id, item] of this.nodes3D.entries()) {
      const proj = this._projectPoint(item.x, item.y, item.z);
      const r = item.baseRadius * proj.scale;
      const entry = { id, ...item, ...proj, r };
      this.projected.set(id, entry);
      renderList.push(entry);
    }

    const isTracing = Boolean(this.filtered.lineage.focusId);

    // Draw 3D Great-Circle / Lofted Bezier Edges + Flowing Photon Streams
    for (const edge of this.filtered.edges) {
      const a = this.nodes3D.get(edge.source);
      const b = this.nodes3D.get(edge.target);
      if (!a || !b) continue;

      const rel = RELATION_TYPES[edge.type] || RELATION_TYPES.related;
      const isTraced = this.filtered.lineage.activeEdgeIds.has(edge.id);
      const isTouch =
        s.selectedNodeId && (edge.source === s.selectedNodeId || edge.target === s.selectedNodeId);

      // Midpoint lofted outward slightly along sphere normal for majestic 3D arc
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const mz = (a.z + b.z) * 0.5;
      const mLen = Math.max(1, Math.hypot(mx, my, mz));
      const loft = 1.18;
      const ctrl3D = { x: (mx / mLen) * 215 * loft, y: (my / mLen) * 215 * loft, z: (mz / mLen) * 215 * loft };

      const pa = this.projected.get(edge.source);
      const pb = this.projected.get(edge.target);
      const pc = this._projectPoint(ctrl3D.x, ctrl3D.y, ctrl3D.z);

      const avgZ = (pa.sz + pb.sz) * 0.5;
      const depthAlpha = Math.max(0.22, Math.min(1, (avgZ + 280) / 480));
      const baseAlpha = isTracing
        ? isTraced
          ? 0.95
          : 0.08
        : isTouch
          ? 0.92
          : 0.48 * depthAlpha;

      const edgeColor = isTraced ? accent : cssVar(rel.colorVar, accent);

      ctx.save();
      ctx.strokeStyle = edgeColor;
      ctx.globalAlpha = baseAlpha;
      ctx.lineWidth = isTraced ? 2.4 : isTouch ? 2.0 : 1.35;
      if (rel.dash) {
        ctx.setLineDash(rel.dash.split(' ').map(Number));
      }
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.quadraticCurveTo(pc.sx, pc.sy, pb.sx, pb.sy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated flowing photon particle along active / traced / keystone edges!
      if (isTraced || isTouch || (!isTracing && baseAlpha > 0.32)) {
        const speed = isTraced ? 0.00075 : 0.00036;
        const t = ((ts * speed + (edge.id.charCodeAt(edge.id.length - 1) * 0.17)) % 1 + 1) % 1;
        const omt = 1 - t;
        const px = omt * omt * pa.sx + 2 * omt * t * pc.sx + t * t * pb.sx;
        const py = omt * omt * pa.sy + 2 * omt * t * pc.sy + t * t * pb.sy;
        ctx.globalAlpha = isTraced ? 0.98 : 0.72 * depthAlpha;
        ctx.fillStyle = isTraced ? gold : edgeColor;
        ctx.beginPath();
        ctx.arc(px, py, isTraced ? 3.1 : 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Live Shift+Drag Linking Wire in 3D
    if (this.linking) {
      const srcP = this.projected.get(this.linking.sourceId);
      if (srcP) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(srcP.sx, srcP.sy);
        ctx.lineTo(this.linking.curX, this.linking.curY);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Painter's Algorithm: sort nodes back-to-front by rotated Z
    renderList.sort((a, b) => a.sz - b.sz);

    for (const item of renderList) {
      const { node, sx, sy, sz, r } = item;
      const tDef = NODE_TYPES[node.type] || NODE_TYPES.paper;
      const color = cssVar(tDef.colorVar, accent);
      const isSelected = s.selectedNodeId === node.id;
      const isHovered = this.hoveredNodeId === node.id;
      const isMulti = s.selectedIds.has(node.id);
      const isDimmed = isTracing && !this.filtered.lineage.activeNodeIds.has(node.id);
      const isNova = s.timelapseActive && node.year === s.timelapseYear;

      const depthFade = Math.max(0.34, Math.min(1, (sz + 310) / 500));
      const alpha = isDimmed ? 0.14 : depthFade;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Time-Lapse Nova Shockwave Ring for newly emerged papers!
      if (isNova) {
        const wave = ((ts * 0.0012) % 1);
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.globalAlpha = (1 - wave) * 0.9;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(sx, sy, r + wave * 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Keystone / Selected / Hovered Luminous Halo
      if (isSelected || node.keystone || isHovered || isMulti) {
        const haloR = r + (isSelected ? 9 : 6);
        ctx.beginPath();
        ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
        ctx.fillStyle = isSelected
          ? cssVar('--accent-soft', 'rgba(200,90,50,0.2)')
          : isMulti
            ? cssVar('--type-concept-soft', 'rgba(30,122,98,0.2)')
            : cssVar('--gold-soft', 'rgba(198,139,44,0.18)');
        ctx.fill();
        ctx.lineWidth = isSelected ? 2 : 1.3;
        ctx.strokeStyle = isSelected ? accent : isMulti ? cssVar('--type-concept') : gold;
        ctx.stroke();
      }

      // Deep-read outer orbital ring
      if (node.status === 'deep') {
        ctx.beginPath();
        ctx.arc(sx, sy, r + 3.8, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // Shape-coded 3D Star Body
      const fillStyle = node.status === 'unread' ? bgSolid : color;
      ctx.fillStyle = fillStyle;
      ctx.strokeStyle = color;
      ctx.lineWidth = node.status === 'unread' ? 2.4 : 1.8;

      if (tDef.shape === 'diamond') {
        const d = r * 1.18;
        ctx.beginPath();
        ctx.moveTo(sx, sy - d);
        ctx.lineTo(sx + d, sy);
        ctx.lineTo(sx, sy + d);
        ctx.lineTo(sx - d, sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (tDef.shape === 'hex') {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k - Math.PI / 6;
          const hx = sx + Math.cos(ang) * r * 1.1;
          const hy = sy + Math.sin(ang) * r * 1.1;
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (tDef.shape === 'ring') {
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = bgSolid;
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = `700 ${Math.max(10, Math.round(r * 0.95))}px Newsreader, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', sx, sy + 0.5);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Crisp 3D Label & Year Stamp
      if (s.showLabels || isSelected || isHovered || isNova) {
        const label =
          node.shortTitle || (node.title.length > 22 ? `${node.title.slice(0, 22)}…` : node.title);
        const fontSize = Math.max(10.5, Math.min(13.5, 11.5 * item.scale));
        ctx.font = `${isSelected || node.keystone ? 600 : 500} ${fontSize.toFixed(1)}px Inter, "Noto Sans SC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const ly = sy + r + 6;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = bgCanvas;
        ctx.lineJoin = 'round';
        ctx.strokeText(label, sx, ly);
        ctx.fillStyle = textPrimary;
        ctx.fillText(label, sx, ly);
      }

      ctx.restore();
    }
  }

  _hitTest(mx, my) {
    // Check front-to-back
    const list = [...this.projected.values()].sort((a, b) => b.sz - a.sz);
    for (const item of list) {
      const dist = Math.hypot(mx - item.sx, my - item.sy);
      if (dist <= Math.max(14, item.r + 6)) {
        return item;
      }
    }
    return null;
  }

  _bindEvents() {
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        e.preventDefault();
        this.zoomBy(e.deltaY < 0 ? 1.1 : 0.91);
      },
      { passive: false }
    );

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active || e.button !== 0) return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = this._hitTest(mx, my);

      if (hit && (store.state.linkMode || e.shiftKey)) {
        e.stopPropagation();
        this.linking = {
          sourceId: hit.id,
          curX: mx,
          curY: my,
          hoverTargetId: null,
        };
        return;
      }

      this.targetRot = null;
      this.isDragging = true;
      this.dragMoved = false;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.downHitId = hit?.id || null;
      this.wrapEl.classList.add('dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (this.linking) {
        this.linking.curX = mx;
        this.linking.curY = my;
        const hit = this._hitTest(mx, my);
        this.linking.hoverTargetId = hit && hit.id !== this.linking.sourceId ? hit.id : null;
        return;
      }

      if (this.isDragging) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        if (Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y) > 4) {
          this.dragMoved = true;
        }
        this.velY = dx * 0.0055;
        this.velX = dy * 0.0055;
        this.rotY += this.velY;
        this.rotX = Math.max(-1.28, Math.min(1.28, this.rotX + this.velX));
        this.lastPointer = { x: e.clientX, y: e.clientY };
        return;
      }

      // Hover tooltip detection when pointer is inside 3D stage
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        const hit = this._hitTest(mx, my);
        this.hoveredNodeId = hit?.id || null;
        this.canvas.style.cursor = hit ? 'pointer' : store.state.linkMode ? 'crosshair' : 'grab';
        if (hit) {
          const n = hit.node;
          const tDef = NODE_TYPES[n.type] || NODE_TYPES.paper;
          this.callbacks.showTooltip?.(
            e.clientX,
            e.clientY,
            `<div style="font-family:var(--font-serif);font-weight:700;font-size:13.5px;margin-bottom:3px;">${escapeHtml(n.title)}</div>
             <div style="font-size:11.5px;color:var(--text-muted);">${tDef.label} · ${n.year || '—'} · ${READING_STATES[n.status]?.label || '未读'} · 点击对焦</div>`
          );
        } else {
          this.callbacks.hideTooltip?.();
        }
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.active) return;
      if (this.linking) {
        const { sourceId, hoverTargetId } = this.linking;
        this.linking = null;
        if (sourceId && hoverTargetId && sourceId !== hoverTargetId) {
          this.callbacks.onOpenLinkPopover?.(sourceId, hoverTargetId, e.clientX, e.clientY);
        }
        return;
      }

      if (this.isDragging) {
        this.isDragging = false;
        this.wrapEl.classList.remove('dragging');
        if (!this.dragMoved && this.downHitId) {
          if (e.metaKey || e.ctrlKey) {
            store.toggleMultiSelect(this.downHitId);
          } else {
            store.selectNode(this.downHitId);
            this.flyToNode(this.downHitId);
          }
        }
        this.downHitId = null;
      }
    });
  }
}
