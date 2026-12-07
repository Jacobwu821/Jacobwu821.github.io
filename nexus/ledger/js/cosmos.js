/**
 * Aether Ledger - 3D Interactive Orbital Wealth Cosmos & Gravity Core Engine
 * Renders every transaction as a living orbital celestial body around a reactive plasma wealth core.
 */
(function (global) {
  const Aether = (global.Aether = global.Aether || {});

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#00f0ff').replace('#', '');
    const bigint = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  class CosmosEngine {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.tooltipEl = null;
      this.width = 0;
      this.height = 0;
      this.dpr = 1;

      // 3D Camera & Orbital Controls
      this.pitch = 0.62; // Tilt angle in radians
      this.yaw = 0.35;
      this.targetPitch = 0.62;
      this.targetYaw = 0.35;
      this.zoom = 1.0;
      this.targetZoom = 1.0;
      this.isDragging = false;
      this.dragStartX = 0;
      this.dragStartY = 0;
      this.hasMovedDrag = false;

      // Simulation State
      this.time = 0;
      this.coreEnergyPulse = 0;
      this.bgStars = [];
      this.orbitalBodies = [];
      this.meteors = [];
      this.sparks = [];
      this.shockwaves = [];
      this.accretionPhotons = [];

      // Interaction State
      this.mouseX = -9999;
      this.mouseY = -9999;
      this.hoveredBody = null;
      this.externalHighlightId = null;
      this.filterCategory = null;
      this.onSelectTransaction = null;

      this.rafId = null;
    }

    mount(canvasEl, tooltipEl, options = {}) {
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.tooltipEl = tooltipEl;
      this.onSelectTransaction = options.onSelectTransaction || null;

      this.initBackgroundStars();
      this.initAccretionPhotons();
      this.bindEvents();
      this.resize();

      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvasEl.parentElement);

      this.syncTransactions(Aether.Store.state.transactions);
      this.start();
    }

    initBackgroundStars() {
      this.bgStars = [];
      for (let i = 0; i < 130; i++) {
        this.bgStars.push({
          x: Math.random(),
          y: Math.random(),
          size: Math.random() * 1.6 + 0.35,
          alpha: Math.random() * 0.55 + 0.15,
          twinkleSpeed: Math.random() * 2.2 + 0.6,
          phase: Math.random() * Math.PI * 2,
          depth: Math.random() * 0.6 + 0.2
        });
      }
    }

    initAccretionPhotons() {
      this.accretionPhotons = [];
      for (let i = 0; i < 28; i++) {
        this.accretionPhotons.push({
          angle: Math.random() * Math.PI * 2,
          progress: Math.random(), // 1 -> 0 spiraling into core
          speed: 0.004 + Math.random() * 0.006,
          color: i % 2 === 0 ? '#10b981' : '#fbbf24'
        });
      }
    }

    resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = Math.max(300, rect.width);
      this.height = Math.max(320, rect.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }

    bindEvents() {
      const c = this.canvas;
      c.addEventListener('pointerdown', (e) => {
        this.isDragging = true;
        this.hasMovedDrag = false;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        c.setPointerCapture(e.pointerId);
      });

      c.addEventListener('pointermove', (e) => {
        const rect = c.getBoundingClientRect();
        this.mouseX = e.clientX - rect.left;
        this.mouseY = e.clientY - rect.top;

        if (this.isDragging) {
          const dx = e.clientX - this.dragStartX;
          const dy = e.clientY - this.dragStartY;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
            this.hasMovedDrag = true;
          }
          this.targetYaw += dx * 0.0065;
          this.targetPitch = Math.max(0.24, Math.min(1.32, this.targetPitch + dy * 0.005));
          this.dragStartX = e.clientX;
          this.dragStartY = e.clientY;
        }
      });

      const endDrag = (e) => {
        if (this.isDragging && !this.hasMovedDrag && this.hoveredBody && this.onSelectTransaction) {
          Aether.Sound.click();
          this.onSelectTransaction(this.hoveredBody.tx);
        }
        this.isDragging = false;
      };

      c.addEventListener('pointerup', endDrag);
      c.addEventListener('pointercancel', endDrag);

      c.addEventListener('pointerleave', () => {
        this.mouseX = -9999;
        this.mouseY = -9999;
        this.hoveredBody = null;
        if (this.tooltipEl) this.tooltipEl.classList.remove('visible');
      });

      c.addEventListener(
        'wheel',
        (e) => {
          // Only zoom when user holds Ctrl/Alt or scrolls intentionally inside canvas center
          if (Math.abs(e.deltaY) > 0) {
            e.preventDefault();
            const factor = e.deltaY > 0 ? -0.07 : 0.07;
            this.targetZoom = Math.max(0.72, Math.min(1.5, this.targetZoom + factor));
          }
        },
        { passive: false }
      );
    }

    resetCamera() {
      this.targetPitch = 0.62;
      this.targetYaw = 0.35;
      this.targetZoom = 1.0;
      this.filterCategory = null;
      this.coreEnergyPulse = 0.6;
      Aether.Sound.click();
    }

    adjustZoom(delta) {
      this.targetZoom = Math.max(0.72, Math.min(1.5, this.targetZoom + delta));
      Aether.Sound.click();
    }

    setExternalHighlight(txId) {
      this.externalHighlightId = txId || null;
    }

    setCategoryFilter(catId) {
      this.filterCategory = this.filterCategory === catId ? null : catId;
    }

    syncTransactions(transactions) {
      const existingMap = new Map(this.orbitalBodies.map((b) => [b.id, b]));
      const baseScale = Math.min(this.width || 600, this.height || 460) * 0.43;

      this.orbitalBodies = transactions.slice(0, 48).map((tx, idx) => {
        const prev = existingMap.get(tx.id);
        const seed = hashString(tx.id);
        const catInfo = Aether.NLP.CATEGORIES[tx.category] || Aether.NLP.CATEGORIES.dining;
        const isIncome = tx.type === 'income';

        // Normalized orbital radius ratio [0.30 .. 0.96]
        let radiusNorm;
        if (isIncome) {
          radiusNorm = 0.30 + (seed % 100) * 0.0009;
        } else {
          const ringBand = (catInfo.orbitIndex % 4) * 0.145;
          const jitter = ((seed >> 4) % 100) * 0.0011;
          radiusNorm = 0.45 + ringBand + jitter;
        }

        const logMag = Math.log10(Math.max(10, Number(tx.amount) || 10));
        const starRadius = isIncome
          ? Math.min(10.5, Math.max(5.0, logMag * 2.25))
          : Math.min(9.5, Math.max(3.6, logMag * 2.05));

        const speedSign = isIncome ? 1 : idx % 2 === 0 ? 1 : -0.85;
        const angularSpeed = ((0.18 + ((seed % 70) / 70) * 0.22) / (radiusNorm * 1.6)) * (speedSign > 0 ? 1 : 0.82);

        return {
          id: tx.id,
          tx,
          catInfo,
          isIncome,
          radiusNorm,
          orbitRadius: radiusNorm * baseScale,
          angle: prev ? prev.angle : ((seed % 360) * Math.PI) / 180,
          angularSpeed,
          inclination: (((seed >> 3) % 40) - 20) * 0.0055,
          starRadius,
          color: catInfo.color,
          birthScale: prev ? prev.birthScale : 1,
          screenX: 0,
          screenY: 0,
          screenZ: 0,
          depthScale: 1
        };
      });
    }

    /**
     * Launches a blazing meteor from bottom console into orbital coordinates!
     */
    launchMeteor(tx) {
      this.syncTransactions(Aether.Store.state.transactions);
      const targetBody = this.orbitalBodies.find((b) => b.id === tx.id);
      if (targetBody) {
        targetBody.birthScale = 0.05;
      }

      const catInfo = Aether.NLP.CATEGORIES[tx.category] || Aether.NLP.CATEGORIES.dining;
      const startX = this.width * 0.5 + (Math.random() - 0.5) * 80;
      const startY = this.height + 20;

      this.meteors.push({
        txId: tx.id,
        startX,
        startY,
        ctrlX: this.width * (0.25 + Math.random() * 0.5),
        ctrlY: this.height * 0.18,
        progress: 0,
        speed: 0.032,
        color: tx.type === 'income' ? '#10b981' : catInfo.color,
        trail: []
      });

      this.coreEnergyPulse = 1.0;
    }

    project3D(x, y, z, cx, cy) {
      // Rotate around Z/Y (yaw) then tilt X (pitch)
      const cosY = Math.cos(this.yaw);
      const sinY = Math.sin(this.yaw);
      const rx = x * cosY - z * sinY;
      const rz = x * sinY + z * cosY;

      const cosP = Math.cos(this.pitch);
      const sinP = Math.sin(this.pitch);
      const ry = y * cosP - rz * sinP;
      const finalZ = y * sinP + rz * cosP;

      const fov = 720;
      const perspective = fov / Math.max(180, fov + finalZ);
      const scale = perspective * this.zoom;

      return {
        x: cx + rx * scale,
        y: cy + ry * scale,
        z: finalZ,
        scale
      };
    }

    spawnImpactExplosion(x, y, color) {
      this.shockwaves.push({
        x,
        y,
        radius: 4,
        maxRadius: 95,
        alpha: 0.95,
        color
      });

      for (let i = 0; i < 26; i++) {
        const angle = (Math.PI * 2 * i) / 26 + Math.random() * 0.2;
        const speed = 1.4 + Math.random() * 3.8;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1.0,
          decay: 0.022 + Math.random() * 0.02,
          size: 1.5 + Math.random() * 2.4,
          color
        });
      }
    }

    start() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      const loop = () => {
        this.renderFrame();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    renderFrame() {
      const ctx = this.ctx;
      if (!ctx || !this.width) return;

      const isLight = Aether.Store.state.settings.theme === 'cryo';
      const theme = Aether.Store.state.settings.theme;
      const telemetry = Aether.Store.getTelemetry();

      // Smooth camera interpolation
      this.pitch += (this.targetPitch - this.pitch) * 0.09;
      if (!this.isDragging && !this.hoveredBody && !this.externalHighlightId) {
        this.targetYaw += 0.0014;
      }
      this.yaw += (this.targetYaw - this.yaw) * 0.09;
      this.zoom += (this.targetZoom - this.zoom) * 0.1;
      this.coreEnergyPulse *= 0.95;

      const dt = this.hoveredBody || this.externalHighlightId ? 0.005 : 0.016;
      this.time += dt;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.width, this.height);

      const cx = this.width * 0.5;
      const cy = this.height * 0.51;
      const baseScale = Math.min(this.width, this.height) * 0.43;

      // 1. Volumetric Nebula Backdrop
      const coreColor =
        telemetry.shieldIntegrity >= 25
          ? theme === 'solaris'
            ? '#fbbf24'
            : theme === 'cryo'
            ? '#2563eb'
            : '#00f0ff'
          : telemetry.shieldIntegrity >= 10
          ? '#f59e0b'
          : '#f43f5e';

      const secondaryGlow =
        theme === 'solaris' ? '#ef4444' : theme === 'cryo' ? '#7c3aed' : '#8b5cf6';

      const nebulaGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, baseScale * 1.25 * this.zoom);
      nebulaGrad.addColorStop(0, hexToRgba(coreColor, isLight ? 0.20 : 0.24));
      nebulaGrad.addColorStop(0.42, hexToRgba(secondaryGlow, isLight ? 0.08 : 0.11));
      nebulaGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = nebulaGrad;
      ctx.fillRect(0, 0, this.width, this.height);

      // 2. Parallax Starfield
      this.bgStars.forEach((star) => {
        const parallaxX = ((star.x * this.width - this.yaw * 35 * star.depth) % this.width + this.width) % this.width;
        const parallaxY = ((star.y * this.height - (this.pitch - 0.6) * 40 * star.depth) % this.height + this.height) % this.height;
        const twinkle = 0.55 + 0.45 * Math.sin(this.time * star.twinkleSpeed * 3 + star.phase);
        ctx.fillStyle = isLight
          ? `rgba(37, 99, 235, ${star.alpha * twinkle * 0.55})`
          : `rgba(226, 242, 255, ${star.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(parallaxX, parallaxY, star.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Draw 3D Orbital Guide Rings
      const ringRadii = [
        { r: 0.31, label: '聚能收入内环', dashed: false, color: '#10b981', alpha: isLight ? 0.28 : 0.32 },
        { r: 0.46, label: '餐饮·日常轨', dashed: true, color: coreColor, alpha: isLight ? 0.16 : 0.18 },
        { r: 0.61, label: '交通·购物轨', dashed: false, color: coreColor, alpha: isLight ? 0.14 : 0.15 },
        { r: 0.76, label: '娱乐·居住轨', dashed: true, color: secondaryGlow, alpha: isLight ? 0.14 : 0.15 },
        { r: 0.91, label: '远日探索外环', dashed: false, color: coreColor, alpha: isLight ? 0.11 : 0.12 }
      ];

      ringRadii.forEach((ring) => {
        const r = ring.r * baseScale;
        ctx.beginPath();
        const steps = 84;
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * Math.PI * 2;
          const p = this.project3D(Math.cos(theta) * r, 0, Math.sin(theta) * r, cx, cy);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = hexToRgba(ring.color, ring.alpha);
        ctx.lineWidth = 1;
        if (ring.dashed) ctx.setLineDash([4, 6]);
        else ctx.setLineDash([]);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // 4. Spiral Accretion Photons feeding into Central Core (when income exists)
      if (telemetry.totalIncome30d > 0) {
        this.accretionPhotons.forEach((ph) => {
          ph.progress -= ph.speed;
          ph.angle += 0.045;
          if (ph.progress <= 0.08) ph.progress = 1.0;

          const r = ph.progress * 0.31 * baseScale;
          const pos = this.project3D(Math.cos(ph.angle) * r, Math.sin(ph.angle * 2) * 4, Math.sin(ph.angle) * r, cx, cy);
          ctx.fillStyle = hexToRgba(ph.color, (1 - ph.progress) * 0.75);
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 1.7 * pos.scale, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // 5. Update & Project All Transaction Orbital Bodies
      let nextHovered = null;
      let minHoverDist = 22;

      this.orbitalBodies.forEach((body) => {
        body.orbitRadius = body.radiusNorm * baseScale;
        body.angle += body.angularSpeed * dt;
        if (body.birthScale < 1) {
          body.birthScale = Math.min(1, body.birthScale + 0.05);
        }

        const x3d = Math.cos(body.angle) * body.orbitRadius;
        const z3d = Math.sin(body.angle) * body.orbitRadius;
        const y3d = Math.sin(body.angle + body.inclination * 10) * body.orbitRadius * body.inclination * 3.2;

        const proj = this.project3D(x3d, y3d, z3d, cx, cy);
        body.screenX = proj.x;
        body.screenY = proj.y;
        body.screenZ = proj.z;
        body.depthScale = proj.scale;

        // Hit-test cursor
        if (!this.isDragging) {
          const dist = Math.hypot(this.mouseX - proj.x, this.mouseY - proj.y);
          if (dist < Math.max(14, body.starRadius * proj.scale + 8) && dist < minHoverDist) {
            minHoverDist = dist;
            nextHovered = body;
          }
        }
      });

      if (nextHovered && nextHovered !== this.hoveredBody) {
        Aether.Sound.hoverStar();
      }
      this.hoveredBody = nextHovered;
      this.canvas.style.cursor = this.isDragging ? 'grabbing' : this.hoveredBody ? 'pointer' : 'grab';

      // Sort back-to-front around the central core (z > 0 is behind, z < 0 is in front)
      const backBodies = this.orbitalBodies.filter((b) => b.screenZ >= 0).sort((a, b) => b.screenZ - a.screenZ);
      const frontBodies = this.orbitalBodies.filter((b) => b.screenZ < 0).sort((a, b) => b.screenZ - a.screenZ);

      // Draw back hemisphere bodies
      backBodies.forEach((b) => this.drawOrbitalBody(ctx, b, cx, cy, baseScale, isLight));

      // 6. Draw Central Reactive Aether Wealth Core
      this.drawCentralCore(ctx, cx, cy, coreColor, secondaryGlow, telemetry, isLight);

      // Draw front hemisphere bodies
      frontBodies.forEach((b) => this.drawOrbitalBody(ctx, b, cx, cy, baseScale, isLight));

      // 7. Animate Meteors (New Transaction Launches!)
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.progress += m.speed;

        const targetBody = this.orbitalBodies.find((b) => b.id === m.txId);
        const endX = targetBody ? targetBody.screenX : cx;
        const endY = targetBody ? targetBody.screenY : cy;

        const t = Math.min(1, m.progress);
        const inv = 1 - t;
        const curX = inv * inv * m.startX + 2 * inv * t * m.ctrlX + t * t * endX;
        const curY = inv * inv * m.startY + 2 * inv * t * m.ctrlY + t * t * endY;

        m.trail.push({ x: curX, y: curY });
        if (m.trail.length > 16) m.trail.shift();

        // Draw blazing comet tail
        for (let j = 1; j < m.trail.length; j++) {
          const p0 = m.trail[j - 1];
          const p1 = m.trail[j];
          const ratio = j / m.trail.length;
          ctx.strokeStyle = hexToRgba(m.color, ratio * 0.9);
          ctx.lineWidth = ratio * 5.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }

        // Comet head
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = m.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(curX, curY, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (m.progress >= 1) {
          this.spawnImpactExplosion(endX, endY, m.color);
          if (targetBody) targetBody.birthScale = 1.35;
          this.coreEnergyPulse = 1.0;
          this.meteors.splice(i, 1);
        }
      }

      // 8. Shockwaves & Sparks
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.radius += 3.2;
        sw.alpha *= 0.92;
        ctx.strokeStyle = hexToRgba(sw.color, sw.alpha);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        if (sw.alpha < 0.03) this.shockwaves.splice(i, 1);
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.96;
        sp.vy *= 0.96;
        sp.life -= sp.decay;
        if (sp.life <= 0) {
          this.sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = hexToRgba(sp.color, sp.life);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * sp.life, 0, Math.PI * 2);
        ctx.fill();
      }

      // 9. Active Target Reticle & Tether Beam
      const activeBody =
        this.hoveredBody ||
        (this.externalHighlightId ? this.orbitalBodies.find((b) => b.id === this.externalHighlightId) : null);

      if (activeBody) {
        this.drawTargetLock(ctx, activeBody, cx, cy, isLight);
        this.updateTooltip(activeBody);
      } else if (this.tooltipEl) {
        this.tooltipEl.classList.remove('visible');
      }

      ctx.restore();
    }

    drawCentralCore(ctx, cx, cy, coreColor, secondaryGlow, telemetry, isLight) {
      const pulse = 1 + Math.sin(this.time * 2.6) * 0.045 + this.coreEnergyPulse * 0.16;
      const coreR = Math.min(this.width, this.height) * 0.082 * this.zoom * pulse;

      // Outer corona halo
      const halo = ctx.createRadialGradient(cx, cy, coreR * 0.2, cx, cy, coreR * 2.7);
      halo.addColorStop(0, hexToRgba(coreColor, isLight ? 0.55 : 0.65));
      halo.addColorStop(0.45, hexToRgba(secondaryGlow, isLight ? 0.18 : 0.26));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 2.7, 0, Math.PI * 2);
      ctx.fill();

      // Polar Fourier Harmonic Energy Ring
      ctx.beginPath();
      const wavePoints = 72;
      const turbulence = telemetry.shieldIntegrity < 35 ? 5.5 : 2.6;
      for (let i = 0; i <= wavePoints; i++) {
        const a = (i / wavePoints) * Math.PI * 2;
        const harmonic =
          Math.sin(a * 5 + this.time * 4) * (turbulence + this.coreEnergyPulse * 7) +
          Math.cos(a * 3 - this.time * 2.7) * 2.2;
        const r = coreR * 1.32 + harmonic * this.zoom;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = hexToRgba(coreColor, 0.72);
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Counter-rotating Gyroscope Astrolabe Ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-this.time * 0.7);
      ctx.strokeStyle = hexToRgba('#ffffff', isLight ? 0.45 : 0.35);
      ctx.lineWidth = 1.2;
      ctx.setLineDash([8, 6, 2, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Inner Plasma Sphere
      const sphereGrad = ctx.createRadialGradient(
        cx - coreR * 0.28,
        cy - coreR * 0.28,
        coreR * 0.08,
        cx,
        cy,
        coreR
      );
      sphereGrad.addColorStop(0, '#ffffff');
      sphereGrad.addColorStop(0.38, coreColor);
      sphereGrad.addColorStop(1, hexToRgba(secondaryGlow, 0.92));

      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Core Telemetry Label underneath
      ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.78)' : 'rgba(226, 232, 240, 0.82)';
      ctx.font = `600 ${Math.max(10, Math.round(11 * this.zoom))}px "JetBrains Mono", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`星核护盾 ${telemetry.shieldIntegrity}%`, cx, cy + coreR * 2.05);
    }

    drawOrbitalBody(ctx, body, cx, cy, baseScale, isLight) {
      const dimmed = this.filterCategory && body.tx.category !== this.filterCategory;
      const alphaMul = dimmed ? 0.16 : body.screenZ > 0 ? 0.72 : 1.0;

      if (body.birthScale > 1) {
        body.birthScale = Math.max(1, body.birthScale - 0.02);
      }

      const r = body.starRadius * body.depthScale * body.birthScale;

      // Curved orbital comet tail in 3D space
      if (!dimmed) {
        ctx.beginPath();
        const tailSteps = 10;
        const tailSpan = body.isIncome ? 0.26 : 0.20;
        for (let s = 0; s <= tailSteps; s++) {
          const pastAngle = body.angle - (s / tailSteps) * tailSpan;
          const tx3 = Math.cos(pastAngle) * body.orbitRadius;
          const tz3 = Math.sin(pastAngle) * body.orbitRadius;
          const ty3 = Math.sin(pastAngle + body.inclination * 10) * body.orbitRadius * body.inclination * 3.2;
          const tp = this.project3D(tx3, ty3, tz3, cx, cy);
          if (s === 0) ctx.moveTo(tp.x, tp.y);
          else ctx.lineTo(tp.x, tp.y);
        }
        ctx.strokeStyle = hexToRgba(body.color, 0.34 * alphaMul);
        ctx.lineWidth = Math.max(1, r * 0.42);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Star outer glow
      const glow = ctx.createRadialGradient(
        body.screenX,
        body.screenY,
        r * 0.15,
        body.screenX,
        body.screenY,
        r * 3.1
      );
      glow.addColorStop(0, hexToRgba(body.color, 0.85 * alphaMul));
      glow.addColorStop(0.5, hexToRgba(body.color, 0.22 * alphaMul));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(body.screenX, body.screenY, r * 3.1, 0, Math.PI * 2);
      ctx.fill();

      // Star solid core
      ctx.fillStyle = dimmed ? hexToRgba(body.color, 0.3) : isLight ? body.color : '#ffffff';
      ctx.beginPath();
      ctx.arc(body.screenX, body.screenY, Math.max(2, r * 0.78), 0, Math.PI * 2);
      ctx.fill();

      // Income diamond halo marker
      if (body.isIncome && !dimmed) {
        ctx.strokeStyle = hexToRgba('#fbbf24', 0.8 * alphaMul);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(body.screenX, body.screenY, r * 1.55, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawTargetLock(ctx, body, cx, cy, isLight) {
      // Laser tether beam from Core to Locked Star
      const beamGrad = ctx.createLinearGradient(cx, cy, body.screenX, body.screenY);
      beamGrad.addColorStop(0, hexToRgba(body.color, 0.12));
      beamGrad.addColorStop(1, hexToRgba(body.color, 0.88));

      ctx.save();
      ctx.strokeStyle = beamGrad;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -this.time * 28;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(body.screenX, body.screenY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Sci-fi rotating HUD Reticle brackets
      const lockR = Math.max(14, body.starRadius * body.depthScale * 2.2);
      ctx.translate(body.screenX, body.screenY);
      ctx.rotate(this.time * 1.8);
      ctx.strokeStyle = isLight ? '#0f172a' : '#ffffff';
      ctx.lineWidth = 1.6;

      for (let k = 0; k < 4; k++) {
        const a0 = (k * Math.PI) / 2 + 0.22;
        const a1 = a0 + 0.72;
        ctx.beginPath();
        ctx.arc(0, 0, lockR, a0, a1);
        ctx.stroke();
      }
      ctx.restore();
    }

    updateTooltip(body) {
      if (!this.tooltipEl) return;
      const { tx, catInfo } = body;
      const moodInfo = Aether.NLP.MOODS[tx.mood] || Aether.NLP.MOODS.essential;
      const sign = tx.type === 'income' ? '+' : '-';
      const amtColor = tx.type === 'income' ? 'var(--emerald)' : 'var(--cyan)';

      this.tooltipEl.innerHTML = `
        <div class="cosmos-tip-head">
          <span class="cosmos-tip-cat" style="color:${catInfo.color}">${catInfo.icon} ${catInfo.name}</span>
          <span class="cosmos-tip-date">${tx.date} ${tx.time || ''}</span>
        </div>
        <div class="cosmos-tip-title">${tx.title}</div>
        <div class="cosmos-tip-foot">
          <span class="cosmos-tip-amt" style="color:${amtColor}">${sign}¥${Number(tx.amount).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</span>
          <span class="cosmos-tip-mood">${moodInfo.icon} ${moodInfo.name}</span>
        </div>
      `;

      const pad = 16;
      let left = body.screenX + 18;
      let top = body.screenY - 36;
      if (left + 235 > this.width - pad) left = body.screenX - 245;
      if (top < pad) top = pad;
      if (top + 96 > this.height - pad) top = this.height - 104;

      this.tooltipEl.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
      this.tooltipEl.classList.add('visible');
    }
  }

  Aether.Cosmos = new CosmosEngine();
})(window);
