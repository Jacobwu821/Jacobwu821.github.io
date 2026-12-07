/**
 * Aether Ledger - Bespoke Interactive Canvas Visualizations
 * 1. Animated Cashflow Energy Sankey River (收支能量流向图)
 * 2. 30-Day Chrono-Pulse Spline & Spending Heatmap (时光脉搏与星耀热力矩阵)
 * 3. Parallel Universe Wealth Time-Machine (平行宇宙复利世界线推演)
 */
(function (global) {
  const Aether = (global.Aether = global.Aether || {});

  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const radius = Array.isArray(r) ? r[0] : (r || 0);
      const rad = Math.min(radius, w / 2, h / 2);
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }

  function hexAlpha(hex, a) {
    const clean = (hex || '#00f0ff').replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }

  function setupHiDPICanvas(canvas) {
    if (!canvas || !canvas.parentElement) return null;
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(260, rect.width);
    const height = Math.max(180, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width, height };
  }

  // ============================================================================
  // 1. ANIMATED CASHFLOW ENERGY SANKEY RIVER
  // ============================================================================
  class EnergyRiverChart {
    constructor() {
      this.canvas = null;
      this.photons = [];
      this.links = [];
      this.hoveredLink = null;
      this.rafId = null;
      this.active = false;
      for (let i = 0; i < 46; i++) {
        this.photons.push({
          linkIdx: i,
          t: Math.random(),
          speed: 0.0035 + Math.random() * 0.0045
        });
      }
    }

    mount(canvas) {
      this.canvas = canvas;
      canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        this.hitTest(mx, my);
      });
      canvas.addEventListener('pointerleave', () => {
        this.hoveredLink = null;
      });
      this.start();
    }

    setActive(flag) {
      this.active = flag;
      if (flag) this.start();
    }

    hitTest(mx, my) {
      let found = null;
      for (const link of this.links) {
        if (mx < link.x0 || mx > link.x1) continue;
        const t = (mx - link.x0) / Math.max(1, link.x1 - link.x0);
        // Cubic bezier Y at t with horizontal tangents: y(t) = (1-t)^3 y0 + 3(1-t)^2 t y0 + 3(1-t) t^2 y1 + t^3 y1
        const u = 1 - t;
        const cy = u * u * u * link.y0 + 3 * u * u * t * link.y0 + 3 * u * t * t * link.y1 + t * t * t * link.y1;
        if (Math.abs(my - cy) <= Math.max(10, link.thickness * 0.55)) {
          found = link;
          break;
        }
      }
      this.hoveredLink = found;
      if (this.canvas) {
        this.canvas.style.cursor = found ? 'pointer' : 'default';
      }
    }

    start() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      const tick = () => {
        if (this.active && this.canvas && this.canvas.offsetParent !== null) {
          this.draw();
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    draw() {
      const setup = setupHiDPICanvas(this.canvas);
      if (!setup) return;
      const { ctx, width, height } = setup;
      const isLight = Aether.Store.state.settings.theme === 'cryo';
      const tel = Aether.Store.getTelemetry();

      ctx.clearRect(0, 0, width, height);

      const totalIn = Math.max(0, tel.totalIncome30d);
      const totalOut = Math.max(0, tel.totalExpense30d);
      const totalFlow = Math.max(totalIn, totalOut, 1);

      if (tel.totalIncome30d === 0 && tel.totalExpense30d === 0) {
        ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
        ctx.font = '500 14px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('暂无近期收支能量流，快在上方记一笔点亮星河吧 ✨', width / 2, height / 2);
        return;
      }

      const padX = Math.min(148, width * 0.18);
      const leftX = padX;
      const midX = width * 0.46;
      const rightX = width - padX - 20;
      const usableH = height - 56;
      const topY = 28;

      // Left Nodes (Incomes + Deficit buffer if out > in)
      const leftItems = Object.entries(tel.incomeCategoryTotals)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => {
          const c = Aether.NLP.CATEGORIES[k] || { name: '其他收入', icon: '💎', color: '#10b981' };
          return { id: k, label: `${c.icon} ${c.name}`, value: v, color: c.color };
        });

      if (totalOut > totalIn) {
        leftItems.push({
          id: 'reserve_draw',
          label: '🏦 动用历史储备',
          value: totalOut - totalIn,
          color: '#f59e0b'
        });
      }

      // Right Nodes (Net Savings + Expense Categories sorted desc)
      const rightItems = [];
      if (totalIn > totalOut) {
        rightItems.push({
          id: 'net_saved',
          label: '🛡️ 净结余沉淀',
          value: totalIn - totalOut,
          color: '#10b981'
        });
      }

      Object.entries(tel.categoryTotals)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .forEach(([k, v]) => {
          const c = Aether.NLP.CATEGORIES[k] || { name: '其他消费', icon: '✨', color: '#00f0ff' };
          rightItems.push({ id: k, label: `${c.icon} ${c.name}`, value: v, color: c.color });
        });

      // Hub bar dimensions
      const hubTotalH = usableH * 0.68;
      const hubTop = topY + (usableH - hubTotalH) * 0.5;

      // Layout Left & Right vertical positions
      const layoutStack = (items) => {
        const gap = items.length > 1 ? Math.min(14, (usableH * 0.22) / (items.length - 1)) : 0;
        const scaleH = usableH - gap * Math.max(0, items.length - 1);
        let curY = topY;
        return items.map((it) => {
          const h = Math.max(8, (it.value / totalFlow) * scaleH);
          const node = { ...it, y: curY, h, cy: curY + h / 2 };
          curY += h + gap;
          return node;
        });
      };

      const leftNodes = layoutStack(leftItems);
      const rightNodes = layoutStack(rightItems);

      this.links = [];
      let hubLeftCursor = hubTop;
      leftNodes.forEach((ln) => {
        const hubSliceH = (ln.value / totalFlow) * hubTotalH;
        this.links.push({
          id: 'in_' + ln.id,
          label: `${ln.label} → 能量中枢`,
          value: ln.value,
          pct: Math.round((ln.value / totalFlow) * 100),
          x0: leftX + 10,
          y0: ln.cy,
          x1: midX - 8,
          y1: hubLeftCursor + hubSliceH / 2,
          thickness: Math.max(4, hubSliceH * 0.9),
          color: ln.color
        });
        hubLeftCursor += hubSliceH;
      });

      let hubRightCursor = hubTop;
      rightNodes.forEach((rn) => {
        const hubSliceH = (rn.value / totalFlow) * hubTotalH;
        this.links.push({
          id: 'out_' + rn.id,
          label: `能量中枢 → ${rn.label}`,
          value: rn.value,
          pct: Math.round((rn.value / totalFlow) * 100),
          x0: midX + 8,
          y0: hubRightCursor + hubSliceH / 2,
          x1: rightX - 10,
          y1: rn.cy,
          thickness: Math.max(4, hubSliceH * 0.9),
          color: rn.color
        });
        hubRightCursor += hubSliceH;
      });

      // Draw Bezier Ribbons
      this.links.forEach((link) => {
        const isHovered = this.hoveredLink && this.hoveredLink.id === link.id;
        const dimOthers = this.hoveredLink && !isHovered;
        const midCtrl = (link.x0 + link.x1) * 0.5;

        const grad = ctx.createLinearGradient(link.x0, link.y0, link.x1, link.y1);
        const baseAlpha = dimOthers ? 0.08 : isHovered ? 0.58 : isLight ? 0.28 : 0.30;
        grad.addColorStop(0, hexAlpha(link.color, baseAlpha));
        grad.addColorStop(0.5, hexAlpha(link.color, baseAlpha * 1.25));
        grad.addColorStop(1, hexAlpha(link.color, baseAlpha));

        ctx.strokeStyle = grad;
        ctx.lineWidth = link.thickness;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(link.x0, link.y0);
        ctx.bezierCurveTo(midCtrl, link.y0, midCtrl, link.y1, link.x1, link.y1);
        ctx.stroke();
      });

      // Draw Flowing Energy Photons along Ribbons
      if (this.links.length > 0) {
        this.photons.forEach((p, idx) => {
          const link = this.links[idx % this.links.length];
          p.t += p.speed;
          if (p.t > 1) p.t -= 1;

          const t = p.t;
          const u = 1 - t;
          const midCtrl = (link.x0 + link.x1) * 0.5;
          const px = u * u * u * link.x0 + 3 * u * u * t * midCtrl + 3 * u * t * t * midCtrl + t * t * t * link.x1;
          const py = u * u * u * link.y0 + 3 * u * u * t * link.y0 + 3 * u * t * t * link.y1 + t * t * t * link.y1;

          ctx.fillStyle = isLight ? link.color : '#ffffff';
          ctx.shadowColor = link.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        });
      }

      // Draw Node Pillars & Labels
      const textPrimary = isLight ? '#0f172a' : '#f1f5f9';
      const textMuted = isLight ? '#475569' : '#94a3b8';

      leftNodes.forEach((ln) => {
        ctx.fillStyle = ln.color;
        ctx.beginPath();
        ctx.roundRect(leftX, ln.y, 10, ln.h, 5);
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = textPrimary;
        ctx.font = '600 12px "PingFang SC", sans-serif';
        ctx.fillText(ln.label, leftX - 10, ln.cy - 2);
        ctx.fillStyle = textMuted;
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.fillText(`¥${ln.value.toLocaleString('zh-CN')}`, leftX - 10, ln.cy + 13);
      });

      // Central Energy Hub Pillar
      const hubGrad = ctx.createLinearGradient(midX, hubTop, midX, hubTop + hubTotalH);
      hubGrad.addColorStop(0, '#10b981');
      hubGrad.addColorStop(0.5, '#00f0ff');
      hubGrad.addColorStop(1, '#8b5cf6');
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.roundRect(midX - 8, hubTop, 16, hubTotalH, 8);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = textPrimary;
      ctx.font = '700 12px "PingFang SC", sans-serif';
      ctx.fillText('⚡ 财富能量中枢', midX, hubTop - 10);

      rightNodes.forEach((rn) => {
        ctx.fillStyle = rn.color;
        ctx.beginPath();
        ctx.roundRect(rightX - 10, rn.y, 10, rn.h, 5);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = textPrimary;
        ctx.font = '600 12px "PingFang SC", sans-serif';
        ctx.fillText(rn.label, rightX + 8, rn.cy - 2);
        ctx.fillStyle = textMuted;
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.fillText(`¥${rn.value.toLocaleString('zh-CN')} (${Math.round((rn.value / totalFlow) * 100)}%)`, rightX + 8, rn.cy + 13);
      });

      // Hover Readout Pill
      if (this.hoveredLink) {
        const hl = this.hoveredLink;
        const pillText = `${hl.label}  ·  ¥${hl.value.toLocaleString('zh-CN', { minimumFractionDigits: 2 })} (${hl.pct}%)`;
        ctx.font = '600 12px "JetBrains Mono", "PingFang SC", sans-serif';
        const tw = ctx.measureText(pillText).width + 28;
        const px = (width - tw) / 2;
        const py = height - 30;

        ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.9)' : 'rgba(9, 13, 28, 0.92)';
        ctx.strokeStyle = hl.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(px, py, tw, 26, 13);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(pillText, width / 2, py + 17);
      }
    }
  }

  // ============================================================================
  // 2. 30-DAY CHRONO-WAVE SPLINE CHART
  // ============================================================================
  class ChronoWaveChart {
    constructor() {
      this.canvas = null;
      this.hoverIdx = -1;
      this.series = [];
    }

    mount(canvas) {
      this.canvas = canvas;
      canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        if (!this.series.length) return;
        const padL = 52;
        const padR = 20;
        const usableW = Math.max(1, rect.width - padL - padR);
        const idx = Math.round(((mx - padL) / usableW) * (this.series.length - 1));
        this.hoverIdx = Math.max(0, Math.min(this.series.length - 1, idx));
        this.draw();
      });
      canvas.addEventListener('pointerleave', () => {
        this.hoverIdx = -1;
        this.draw();
      });
    }

    draw() {
      const setup = setupHiDPICanvas(this.canvas);
      if (!setup) return;
      const { ctx, width, height } = setup;
      const isLight = Aether.Store.state.settings.theme === 'cryo';
      const txs = Aether.Store.state.transactions;

      ctx.clearRect(0, 0, width, height);

      // Build 30-day bucket array
      const days = [];
      const dayMap = {};
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const iso = Aether.NLP.formatLocalISO(d);
        const entry = {
          date: iso,
          shortLabel: `${d.getMonth() + 1}/${d.getDate()}`,
          expense: 0,
          income: 0
        };
        days.push(entry);
        dayMap[iso] = entry;
      }

      txs.forEach((t) => {
        if (dayMap[t.date]) {
          if (t.type === 'income') dayMap[t.date].income += Number(t.amount) || 0;
          else dayMap[t.date].expense += Number(t.amount) || 0;
        }
      });

      this.series = days;

      // Cap extreme salary spikes softly on visual Y scale using square-root/capped hybrid or clean max
      const maxExpense = Math.max(300, ...days.map((d) => d.expense));
      const padL = 52;
      const padR = 20;
      const padT = 24;
      const padB = 30;
      const plotW = width - padL - padR;
      const plotH = height - padT - padB;

      // Grid lines
      ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.07)' : 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 3; g++) {
        const y = padT + (g / 3) * plotH;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(width - padR, y);
        ctx.stroke();

        const val = Math.round(maxExpense * (1 - g / 3));
        ctx.fillStyle = isLight ? '#64748b' : '#64748b';
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`¥${val}`, padL - 8, y + 3);
      }

      const pts = days.map((d, i) => ({
        x: padL + (i / (days.length - 1)) * plotW,
        y: padT + plotH - Math.min(1, d.expense / maxExpense) * plotH,
        incY: d.income > 0 ? padT + 10 : null,
        data: d
      }));

      // Smooth Catmull/Midpoint Area Fill for Daily Expense
      ctx.beginPath();
      ctx.moveTo(pts[0].x, padT + plotH);
      ctx.lineTo(pts[0].x, pts[0].y);
      for (let i = 0; i < pts.length - 1; i++) {
        const xc = (pts[i].x + pts[i + 1].x) / 2;
        const yc = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.lineTo(pts[pts.length - 1].x, padT + plotH);
      ctx.closePath();

      const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      areaGrad.addColorStop(0, isLight ? 'rgba(37, 99, 235, 0.30)' : 'rgba(0, 240, 255, 0.34)');
      areaGrad.addColorStop(1, 'rgba(0, 240, 255, 0.0)');
      ctx.fillStyle = areaGrad;
      ctx.fill();

      // Stroke Spline
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < pts.length - 1; i++) {
        const xc = (pts[i].x + pts[i + 1].x) / 2;
        const yc = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.strokeStyle = isLight ? '#2563eb' : '#00f0ff';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Income Star Beacons along timeline
      pts.forEach((p, idx) => {
        if (p.data.income > 0) {
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(p.x, padT + 8, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (idx % 6 === 0 || idx === pts.length - 1) {
          ctx.fillStyle = '#64748b';
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(p.data.shortLabel, p.x, height - 8);
        }
      });

      // Interactive Hover Scrubber
      if (this.hoverIdx >= 0 && pts[this.hoverIdx]) {
        const hp = pts[this.hoverIdx];
        ctx.strokeStyle = isLight ? 'rgba(37, 99, 235, 0.5)' : 'rgba(0, 240, 255, 0.55)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(hp.x, padT);
        ctx.lineTo(hp.x, padT + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = isLight ? '#2563eb' : '#00f0ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const label = `${hp.data.date}  支出 ¥${hp.data.expense.toFixed(1)}${hp.data.income > 0 ? ` · 收入 +¥${hp.data.income.toFixed(0)}` : ''}`;
        ctx.font = '600 11px "JetBrains Mono", "PingFang SC", sans-serif';
        const bw = ctx.measureText(label).width + 20;
        const bx = Math.min(width - bw - 8, Math.max(8, hp.x - bw / 2));
        ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.92)' : 'rgba(8, 12, 26, 0.94)';
        ctx.beginPath();
        ctx.roundRect(bx, 4, bw, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(label, bx + bw / 2, 18);
      }
    }
  }

  // ============================================================================
  // 3. PARALLEL UNIVERSE WEALTH TIME-MACHINE
  // ============================================================================
  class TimeMachineChart {
    constructor() {
      this.canvas = null;
      this.hoverYear = 10;
    }

    mount(canvas) {
      this.canvas = canvas;
      canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const padL = 68;
        const padR = 24;
        const yr = Math.round(((mx - padL) / Math.max(1, rect.width - padL - padR)) * 10);
        this.hoverYear = Math.max(0, Math.min(10, yr));
        if (this.lastParams) this.draw(this.lastParams);
      });
    }

    draw(params = {}) {
      this.lastParams = params;
      const setup = setupHiDPICanvas(this.canvas);
      if (!setup) return;
      const { ctx, width, height } = setup;
      const isLight = Aether.Store.state.settings.theme === 'cryo';
      const tel = Aether.Store.getTelemetry();

      const cutImpulsePct = Number(params.cutImpulsePct ?? 40) / 100;
      const extraMonthly = Number(params.extraMonthly ?? 1500);
      const annualYield = Number(params.annualYield ?? 7) / 100;

      const startPrincipal = Math.max(0, tel.netWorth);
      const baseMonthlySave = Math.max(800, tel.netCashflow30d > 0 ? tel.netCashflow30d * 0.45 : 2500);
      const nonEssentialPool =
        (tel.moodTotals.impulse || 0) + (tel.moodTotals.joy || 0) * 0.5 + 800;
      const rescuedMonthly = nonEssentialPool * cutImpulsePct + extraMonthly;

      const years = 10;
      const baselinePts = [];
      const awakenedPts = [];

      const baseRate = 0.022 / 12; // Normal cash yield 2.2%
      const optRate = annualYield / 12;

      let bBal = startPrincipal;
      let aBal = startPrincipal;

      for (let y = 0; y <= years; y++) {
        baselinePts.push({ year: y, val: Math.round(bBal) });
        awakenedPts.push({ year: y, val: Math.round(aBal) });
        for (let m = 0; m < 12; m++) {
          bBal = bBal * (1 + baseRate) + baseMonthlySave;
          aBal = aBal * (1 + optRate) + baseMonthlySave + rescuedMonthly;
        }
      }

      ctx.clearRect(0, 0, width, height);

      const maxVal = Math.max(10000, awakenedPts[years].val * 1.08);
      const padL = 68;
      const padR = 24;
      const padT = 26;
      const padB = 34;
      const plotW = width - padL - padR;
      const plotH = height - padT - padB;

      const toX = (y) => padL + (y / years) * plotW;
      const toY = (v) => padT + plotH - (v / maxVal) * plotH;

      // Grid
      ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const y = padT + (g / 4) * plotH;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(width - padR, y);
        ctx.stroke();

        const v = maxVal * (1 - g / 4);
        ctx.fillStyle = '#64748b';
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`¥${(v / 10000).toFixed(1)}w`, padL - 8, y + 3);
      }

      // Delta Divergence Glow Ribbon between Awakened & Baseline
      ctx.beginPath();
      awakenedPts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(toX(p.year), toY(p.val));
        else ctx.lineTo(toX(p.year), toY(p.val));
      });
      for (let i = baselinePts.length - 1; i >= 0; i--) {
        const p = baselinePts[i];
        ctx.lineTo(toX(p.year), toY(p.val));
      }
      ctx.closePath();
      const deltaGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      deltaGrad.addColorStop(0, hexAlpha('#10b981', isLight ? 0.25 : 0.30));
      deltaGrad.addColorStop(1, hexAlpha('#00f0ff', 0.04));
      ctx.fillStyle = deltaGrad;
      ctx.fill();

      // Draw Baseline Worldline
      ctx.beginPath();
      baselinePts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(toX(p.year), toY(p.val));
        else ctx.lineTo(toX(p.year), toY(p.val));
      });
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Awakened Worldline
      ctx.beginPath();
      awakenedPts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(toX(p.year), toY(p.val));
        else ctx.lineTo(toX(p.year), toY(p.val));
      });
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Year labels
      for (let y = 0; y <= years; y += 2) {
        ctx.fillStyle = '#64748b';
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(y === 0 ? '现在' : `+${y}年`, toX(y), height - 10);
      }

      // Highlight selected year marker
      const hy = this.hoverYear;
      const hx = toX(hy);
      const bVal = baselinePts[hy].val;
      const aVal = awakenedPts[hy].val;
      const diff = aVal - bVal;

      ctx.strokeStyle = hexAlpha('#10b981', 0.5);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx, padT);
      ctx.lineTo(hx, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(hx, toY(bVal), 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(hx, toY(aVal), 6, 0, Math.PI * 2);
      ctx.fill();

      return {
        year: hy,
        baseline10y: baselinePts[10].val,
        awakened10y: awakenedPts[10].val,
        delta10y: awakenedPts[10].val - baselinePts[10].val,
        hoverBaseline: bVal,
        hoverAwakened: aVal,
        hoverDelta: diff,
        rescuedMonthly: Math.round(rescuedMonthly)
      };
    }
  }

  Aether.Charts = {
    EnergyRiver: new EnergyRiverChart(),
    ChronoWave: new ChronoWaveChart(),
    TimeMachine: new TimeMachineChart()
  };
})(window);
