/**
 * Aether Ledger - Cyber Holographic Thermal Receipt Generator & PNG Poster Exporter
 */
(function (global) {
  const Aether = (global.Aether = global.Aether || {});

  function evaluatePersona(tel) {
    const exp = Math.max(1, tel.totalExpense30d);
    const impulseRatio = (tel.moodTotals.impulse || 0) / exp;
    const growthRatio = (tel.moodTotals.growth || 0) / exp;
    const joyRatio = (tel.moodTotals.joy || 0) / exp;

    if (tel.totalExpense30d === 0 && tel.totalIncome30d === 0) {
      return {
        rank: 'INIT',
        title: '初入星海观测员',
        quote: '引力星核已就绪，等待你的第一颗账单星辰划破夜空。'
      };
    }
    if (tel.savingsRate >= 55 && impulseRatio < 0.12) {
      return {
        rank: 'SSR',
        title: '星河领航指挥官',
        quote: '理性与热爱精密共振，你的财富引力场稳如恒星内核。'
      };
    }
    if (growthRatio >= 0.12) {
      return {
        rank: 'SR+',
        title: '复利跃迁筑梦师',
        quote: '持续向自我进化注入能量，时间正在你的轨道上加速复利。'
      };
    }
    if (impulseRatio >= 0.25) {
      return {
        rank: 'ALERT',
        title: '超新星多巴胺猎手',
        quote: '近期冲动消费耀斑频发，留意守护你的星际心愿护盾！'
      };
    }
    if (joyRatio >= 0.28 && tel.savingsRate >= 20) {
      return {
        rank: 'SR',
        title: '极光生活收藏家',
        quote: '既能稳筑储蓄护盾，又不辜负每一场人间烟火与快乐。'
      };
    }
    return {
      rank: 'A+',
      title: '星轨平衡漫游者',
      quote: '收支能量平稳巡航，每一分流向都在清晰的星图之中。'
    };
  }

  function buildReceiptHTML() {
    const tel = Aether.Store.getTelemetry();
    const persona = evaluatePersona(tel);
    const txs = Aether.Store.state.transactions;
    const topExpenses = txs
      .filter((t) => t.type === 'expense')
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const catEntries = Object.entries(tel.categoryTotals)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const serial = 'AE-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);

    // Deterministic barcode bars
    let barsSVG = '';
    let x = 8;
    for (let i = 0; i < 44; i++) {
      const w = (i * 7 + 3) % 3 === 0 ? 3.5 : 1.5;
      barsSVG += `<rect x="${x}" y="4" width="${w}" height="34" fill="#0f172a"/>`;
      x += w + ((i % 2) + 1.8);
    }

    return `
      <div class="cyber-receipt-paper" id="cyberReceiptPaper">
        <div class="receipt-holo-foil"></div>
        <div class="receipt-zig-top"></div>
        <div class="receipt-header">
          <div class="receipt-brand">✦ AETHER LEDGER · 星轨天文台 ✦</div>
          <div class="receipt-sub">CHRONO-FINANCIAL TELEMETRY SLIP</div>
          <div class="receipt-meta">
            <span>NO: ${serial}</span>
            <span>周期: 近30日星轨</span>
          </div>
        </div>

        <div class="receipt-divider">----------------------------------------</div>

        <div class="receipt-persona-box">
          <div class="persona-badge">人格评级 · ${persona.rank}</div>
          <div class="persona-title">「${persona.title}」</div>
          <div class="persona-quote">${persona.quote}</div>
        </div>

        <div class="receipt-divider">----------------------------------------</div>

        <div class="receipt-kpi-rows">
          <div class="r-row">
            <span>总能量流入 (INCOME)</span>
            <strong class="r-mono">+¥${tel.totalIncome30d.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</strong>
          </div>
          <div class="r-row">
            <span>总轨道消耗 (EXPENSE)</span>
            <strong class="r-mono">-¥${tel.totalExpense30d.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</strong>
          </div>
          <div class="r-row r-highlight">
            <span>净引力结余 (NET FLOW)</span>
            <strong class="r-mono">${tel.netCashflow30d >= 0 ? '+' : ''}¥${tel.netCashflow30d.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</strong>
          </div>
          <div class="r-row">
            <span>储蓄率 / 护盾完整度</span>
            <strong class="r-mono">${tel.savingsRate}% / ${tel.shieldIntegrity}%</strong>
          </div>
        </div>

        <div class="receipt-divider">----------- 星系消耗占比 TOP -----------</div>

        <div class="receipt-cats">
          ${
            catEntries.length
              ? catEntries
                  .map(([catId, val]) => {
                    const c = Aether.NLP.CATEGORIES[catId] || { icon: '✨', name: catId };
                    const pct = Math.round((val / Math.max(1, tel.totalExpense30d)) * 100);
                    return `
                      <div class="r-cat-item">
                        <div class="r-cat-line">
                          <span>${c.icon} ${c.name}</span>
                          <span class="r-mono">¥${val.toFixed(0)} (${pct}%)</span>
                        </div>
                        <div class="r-cat-bar"><i style="width:${pct}%"></i></div>
                      </div>
                    `;
                  })
                  .join('')
              : '<div class="r-empty">暂无消费记录</div>'
          }
        </div>

        <div class="receipt-divider">----------- 最大引力账单 TOP5 -----------</div>

        <div class="receipt-top-list">
          ${
            topExpenses.length
              ? topExpenses
                  .map(
                    (tx, idx) => `
                    <div class="r-top-item">
                      <span class="r-top-name">0${idx + 1}. ${tx.title.slice(0, 13)}</span>
                      <span class="r-mono">¥${tx.amount.toFixed(2)}</span>
                    </div>
                  `
                  )
                  .join('')
              : '<div class="r-empty">暂无大额支出</div>'
          }
        </div>

        <div class="receipt-divider">========================================</div>

        <div class="receipt-barcode">
          <svg viewBox="0 0 ${Math.ceil(x + 10)} 42" width="100%" height="42" preserveAspectRatio="none">
            ${barsSVG}
          </svg>
          <div class="r-serial-foot">${serial} · VERIFIED BY AETHER CORE</div>
        </div>
        <div class="receipt-zig-bottom"></div>
      </div>
    `;
  }

  /**
   * Renders a crisp high-DPI PNG poster of the cyber receipt for instant download
   */
  function downloadReceiptPNG() {
    const tel = Aether.Store.getTelemetry();
    const persona = evaluatePersona(tel);
    const txs = Aether.Store.state.transactions
      .filter((t) => t.type === 'expense')
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const dpr = 2;
    const w = 440;
    const h = 720;
    const canvas = document.createElement('canvas');
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // Dark cosmic frame backdrop
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#060918');
    bg.addColorStop(1, '#131b38');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Glow accents
    const glow = ctx.createRadialGradient(w * 0.8, 90, 10, w * 0.8, 90, 220);
    glow.addColorStop(0, 'rgba(0, 240, 255, 0.25)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Paper body
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(32, 32, w - 64, h - 64, 14);
    ctx.fill();

    // Header strip
    const headGrad = ctx.createLinearGradient(32, 32, w - 32, 110);
    headGrad.addColorStop(0, '#0f172a');
    headGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.roundRect(32, 32, w - 64, 86, [14, 14, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#00f0ff';
    ctx.font = 'bold 16px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦ AETHER LEDGER · 星轨账本月度小票 ✦', w / 2, 68);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillText(`DATE: ${new Date().toISOString().slice(0, 10)}  ·  SHIELD: ${tel.shieldIntegrity}%`, w / 2, 94);

    // Persona Card
    ctx.fillStyle = '#eff6ff';
    ctx.strokeStyle = '#bfdbfe';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(52, 136, w - 104, 86, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2563eb';
    ctx.font = 'bold 12px "PingFang SC", sans-serif';
    ctx.fillText(`星际财务人格 · ${persona.rank}`, w / 2, 160);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px "PingFang SC", sans-serif';
    ctx.fillText(`「${persona.title}」`, w / 2, 188);
    ctx.fillStyle = '#475569';
    ctx.font = '11px "PingFang SC", sans-serif';
    ctx.fillText(persona.quote.slice(0, 26), w / 2, 210);

    // KPIs
    let y = 254;
    const drawRow = (label, val, color = '#0f172a', bold = false) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = `${bold ? 'bold' : '500'} 13px "PingFang SC", sans-serif`;
      ctx.fillText(label, 56, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = color;
      ctx.font = `bold 14px "JetBrains Mono", monospace`;
      ctx.fillText(val, w - 56, y);
      y += 30;
    };

    drawRow('近30日总流入 (INCOME)', `+¥${tel.totalIncome30d.toFixed(2)}`, '#059669');
    drawRow('近30日总支出 (EXPENSE)', `-¥${tel.totalExpense30d.toFixed(2)}`, '#0f172a');
    drawRow('净结余能量 (NET FLOW)', `${tel.netCashflow30d >= 0 ? '+' : ''}¥${tel.netCashflow30d.toFixed(2)}`, '#2563eb', true);
    drawRow('当前总净资产 (NET WORTH)', `¥${tel.netWorth.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`, '#0f172a', true);

    // Divider
    ctx.strokeStyle = '#cbd5e1';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(54, y - 8);
    ctx.lineTo(w - 54, y - 8);
    ctx.stroke();
    ctx.setLineDash([]);

    y += 18;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px "PingFang SC", sans-serif';
    ctx.fillText('最大引力支出 TOP 5', 56, y);
    y += 26;

    txs.forEach((tx, idx) => {
      const cat = Aether.NLP.CATEGORIES[tx.category] || { icon: '•' };
      ctx.textAlign = 'left';
      ctx.fillStyle = '#334155';
      ctx.font = '12px "PingFang SC", sans-serif';
      ctx.fillText(`0${idx + 1}. ${cat.icon} ${tx.title.slice(0, 14)}`, 56, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText(`¥${tx.amount.toFixed(2)}`, w - 56, y);
      y += 26;
    });

    // Barcode footer
    const barY = h - 108;
    let bx = 66;
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 46; i++) {
      const bw = (i * 5 + 1) % 3 === 0 ? 4 : 1.8;
      ctx.fillRect(bx, barY, bw, 32);
      bx += bw + ((i % 2) + 2.2);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText('GENERATED BY AETHER LEDGER OBSERVATORY', w / 2, h - 54);

    const link = document.createElement('a');
    link.download = `星轨账本小票_${new Date().toISOString().slice(0, 10)}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  Aether.Receipt = {
    evaluatePersona,
    buildReceiptHTML,
    downloadReceiptPNG
  };
})(window);
