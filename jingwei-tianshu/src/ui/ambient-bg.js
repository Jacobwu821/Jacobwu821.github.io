/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Subtle Ambient Astrolabe & Star-Dust Layer
   Ultra-low-overhead background canvas adapting dynamically to all 4 themes
   ========================================================================== */

export function initAmbientBackground(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let dpr = 1;
  let angle = 0;

  const motes = Array.from({ length: 34 }, (_, i) => ({
    x: ((i * 73) % 100) / 100,
    y: ((i * 41 + 17) % 100) / 100,
    r: 0.8 + (i % 3) * 0.55,
    vx: ((i % 2 === 0 ? 1 : -1) * (0.04 + (i % 5) * 0.015)) / 1000,
    vy: -((0.03 + (i % 4) * 0.015) / 1000),
    phase: i * 0.7,
  }));

  function resize() {
    const rect = canvas.parentElement?.getBoundingClientRect();
    if (!rect) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = rect.width;
    h = rect.height;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  window.addEventListener('resize', resize);

  function renderFrame(ts) {
    if (!document.hidden && w > 0 && h > 0) {
      ctx.clearRect(0, 0, w, h);
      const style = getComputedStyle(document.documentElement);
      const ringCol = style.getPropertyValue('--ambient-ring').trim() || 'rgba(140,120,90,0.08)';
      const moteCol = style.getPropertyValue('--ambient-mote').trim() || 'rgba(180,100,60,0.22)';

      // Subtle watermark astrolabe degree rings in background
      const cx = w * 0.5;
      const cy = h * 0.52;
      const baseR = Math.min(w, h) * 0.43;
      angle += 0.00045;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = ringCol;
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.arc(0, 0, baseR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.rotate(angle);
      ctx.setLineDash([3, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 24 subtle solar-term / lunar-mansion ticks along outer ring
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const inner = k % 6 === 0 ? baseR - 9 : baseR - 4.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * (baseR + 3), Math.sin(a) * (baseR + 3));
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();

      // Gentle drifting mineral / starlight motes
      ctx.fillStyle = moteCol;
      for (const m of motes) {
        m.x = (m.x + m.vx + 1) % 1;
        m.y = (m.y + m.vy + 1) % 1;
        const pulse = 0.45 + 0.55 * Math.sin(ts * 0.0012 + m.phase);
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(renderFrame);
  }

  requestAnimationFrame(renderFrame);
}
