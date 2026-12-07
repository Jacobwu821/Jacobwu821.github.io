/**
 * Multi-Codebase Lab Studio Engine
 * Built-in Cavity QED Instruments + Local Folder Codebase Mounter + In-Browser Python (Pyodide WASM) & HTML Runner
 */
(function () {
  const THEME_KEY = 'cqed_suite_theme';
  const REPOS_STATE_KEY = 'nexus_lab_repos_v1';

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function applyTheme(t) {
    const valid = ['observatory', 'ivory', 'celadon'].includes(t) ? t : 'observatory';
    document.documentElement.setAttribute('data-theme', valid);
    try { localStorage.setItem(THEME_KEY, valid); } catch (e) {}
    document.querySelectorAll('.theme-btn').forEach((b) => b.classList.toggle('active', b.dataset.themeVal === valid));
  }

  function loadRepos() {
    try {
      const raw = localStorage.getItem(REPOS_STATE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (Array.isArray(p) && p.length) return p;
      }
    } catch (e) {}
    return JSON.parse(JSON.stringify(window.LAB_REPOS_MANIFEST || []));
  }

  let repos = loadRepos();
  let activeRepoId = repos[0]?.id || 'repo-fp-gaussian';
  let searchFilter = '';

  // Uploaded local codebase files in memory
  let uploadedFiles = [];
  let activeFileIndex = 0;
  let pyodideInstance = null;
  let pyodideLoading = false;

  function saveRepos() {
    try { localStorage.setItem(REPOS_STATE_KEY, JSON.stringify(repos)); } catch (e) {}
  }

  // Render Left Multi-Codebase Dock
  function renderRepoDock() {
    const q = searchFilter.trim().toLowerCase();
    const list = repos.filter((r) => !q || (r.name + ' ' + r.slug + ' ' + r.category + ' ' + r.lang).toLowerCase().includes(q));

    const el = document.getElementById('repo-list');
    el.innerHTML = list.map((r) => `
      <button class="repo-item ${r.id === activeRepoId ? 'active' : ''}" data-select-repo="${escapeHtml(r.id)}" type="button">
        <div class="repo-slug">
          <span><span class="status-dot ${r.status === 'template' ? 'template' : ''}"></span>${escapeHtml(r.slug)}</span>
          <span style="opacity:0.75">${escapeHtml(r.lang)}</span>
        </div>
        <div style="font-weight:700;font-size:13.5px;margin-bottom:3px;color:var(--text-primary)">${escapeHtml(r.name)}</div>
        <div style="font-size:11.5px;color:var(--text-muted);line-height:1.42;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${escapeHtml(r.desc)}</div>
      </button>
    `).join('');

    el.querySelectorAll('[data-select-repo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeRepoId = btn.dataset.selectRepo;
        renderRepoDock();
        renderActiveStage();
      });
    });
  }

  // Render Right Main Stage according to activeRepo
  function renderActiveStage() {
    const repo = repos.find((r) => r.id === activeRepoId) || repos[0];
    if (!repo) return;

    const headerEl = document.getElementById('stage-header');
    headerEl.innerHTML = `
      <div>
        <div style="font-family:var(--font-mono);font-size:11.5px;color:var(--accent-cyan)">
          CODEBASE MODULE · ${escapeHtml(repo.slug)} · ${escapeHtml(repo.version || 'v1.0')} (${escapeHtml(repo.category || 'Lab Tool')})
        </div>
        <h1 style="font-family:var(--font-serif);font-size:23px;margin:4px 0">${escapeHtml(repo.name)}</h1>
        <p style="margin:0;font-size:13.2px;color:var(--text-muted);max-width:820px">${escapeHtml(repo.desc)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${repo.isCustomSlot || repo.builtinType === 'external-slot' ? `<button class="btn" id="del-custom-repo-btn" type="button" style="color:var(--accent-rose)">删除插槽</button>` : ''}
        <button class="btn" id="show-protocol-btn" type="button">📖 本地代码库接入指南</button>
      </div>
    `;

    document.getElementById('show-protocol-btn')?.addEventListener('click', () => {
      document.getElementById('modal-backdrop').classList.add('open');
      document.getElementById('protocol-modal').classList.add('open');
    });

    document.getElementById('del-custom-repo-btn')?.addEventListener('click', () => {
      if (repos.length <= 1) return;
      repos = repos.filter((x) => x.id !== repo.id);
      activeRepoId = repos[0].id;
      saveRepos();
      renderRepoDock();
      renderActiveStage();
      showToast('已移除该代码库插槽');
    });

    const bodyEl = document.getElementById('stage-body');
    if (repo.builtinType === 'fp-designer') renderFpDesigner(bodyEl);
    else if (repo.builtinType === 'vrs-analyzer') renderVrsAnalyzer(bodyEl);
    else if (repo.builtinType === 'trace-fitter') renderTraceFitter(bodyEl);
    else if (repo.builtinType === 'local-runner') renderLocalRunner(bodyEl, repo);
    else renderExternalSlot(bodyEl, repo);
  }

  // =========================================================================
  // MODULE 1: Fabry-Perot Optical Resonator Stability & Gaussian Mode Designer
  // =========================================================================
  function renderFpDesigner(container) {
    container.innerHTML = `
      <div class="instrument-card inst-grid-2col">
        <div>
          <div class="ctrl-box">
            <div class="ctrl-label"><span>波长 λ</span><span><input type="number" class="inp" id="fp-wl-num" step="0.001" min="200" max="3000" style="width:104px;padding:3px 6px;text-align:right" /> nm</span></div>
            <select class="inp" id="fp-wl">
              <option value="780.241" selected>780.241 nm (⁸⁷Rb D₂ 线)</option>
              <option value="852.347">852.347 nm (¹³³Cs D₂ 线)</option>
              <option value="578.42">578.420 nm (¹⁷¹Yb 钟跃迁)</option>
              <option value="698.45">698.450 nm (⁸⁷Sr 钟跃迁)</option>
              <option value="854.21">854.210 nm (⁴⁰Ca⁺ 离子腔跃迁)</option>
              <option value="1550.0">1550.00 nm (通信 C 波段)</option>
            </select>
          </div>
          <div class="ctrl-box">
            <div class="ctrl-label"><span>腔镜间距 L</span><span><input type="number" class="inp" id="fp-l-num" step="0.001" min="0.001" style="width:104px;padding:3px 6px;text-align:right" /> mm</span></div>
            <input type="range" id="fp-l" min="0.2" max="120" step="0.2" value="10.0" style="width:100%;accent-color:var(--accent-cyan)" />
          </div>
          <div class="ctrl-box">
            <div class="ctrl-label"><span>左腔镜曲率半径 R₁</span><span><input type="number" class="inp" id="fp-r1-num" step="0.001" min="0.001" style="width:104px;padding:3px 6px;text-align:right" /> mm</span></div>
            <input type="range" id="fp-r1" min="2" max="200" step="0.5" value="25.0" style="width:100%;accent-color:var(--accent-cyan)" />
          </div>
          <div class="ctrl-box">
            <div class="ctrl-label"><span>右腔镜曲率半径 R₂</span><span><input type="number" class="inp" id="fp-r2-num" step="0.001" min="0.001" style="width:104px;padding:3px 6px;text-align:right" /> mm</span></div>
            <input type="range" id="fp-r2" min="2" max="200" step="0.5" value="25.0" style="width:100%;accent-color:var(--accent-cyan)" />
          </div>
          <div class="ctrl-box">
            <div class="ctrl-label"><span>镜面强度反射率 R（两镜相同，不计损耗）</span><span class="ctrl-val" id="fp-ref-val">99.992%</span></div>
            <input type="range" id="fp-ref" min="99.0" max="99.999" step="0.001" value="99.992" style="width:100%;accent-color:var(--accent-amber)" />
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);line-height:1.55">
            滑块用于粗调，右侧数字框可直接输入精确值（近共心 / 近平面腔对 L 很敏感，需要输到 µm）。<br>
            公式：g<sub>i</sub> = 1 − L/R<sub>i</sub>；ℱ = π√R/(1−R)；κ/2π = FSR/ℱ（全宽）；V = (π/4)·w₀²·L。
          </div>
        </div>

        <div>
          <div class="metrics-6">
            <div class="m-tile"><span class="m-k">几何稳定积 g₁·g₂</span><span class="m-v" id="fp-g1g2">--</span></div>
            <div class="m-tile"><span class="m-k">自由光谱区 FSR</span><span class="m-v" id="fp-fsr">--</span></div>
            <div class="m-tile"><span class="m-k">腔精细度 Finesse ℱ</span><span class="m-v" id="fp-fin">--</span></div>
            <div class="m-tile"><span class="m-k">腔场线宽 κ / 2π</span><span class="m-v" id="fp-kappa">--</span></div>
            <div class="m-tile"><span class="m-k">基模束腰半径 w₀</span><span class="m-v" id="fp-w0">--</span></div>
            <div class="m-tile"><span class="m-k">模体积 V_mode (mm³)</span><span class="m-v" id="fp-vmode">--</span></div>
          </div>

          <div class="plot-frame">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <strong style="font-size:13px">高斯基模 TEM₀₀ 腔内空间包络 w(z)</strong>
              <span id="fp-stab-badge" style="font-family:var(--font-mono);font-size:11.5px;color:var(--accent-emerald)"></span>
            </div>
            <svg id="fp-beam-svg" viewBox="0 0 540 165" style="width:100%;height:auto"></svg>
          </div>

          <div class="plot-frame" style="margin-bottom:0">
            <strong style="font-size:13px;display:block;margin-bottom:6px">谐振腔 (g₁, g₂) 稳定性双曲相图（十字光标为当前工作点）</strong>
            <svg id="fp-gdiagram-svg" viewBox="0 0 540 170" style="width:100%;height:auto"></svg>
          </div>
        </div>
      </div>
    `;

    function calcFp() {
      const num = (id, fallback) => {
        const v = parseFloat(document.getElementById(id).value);
        return Number.isFinite(v) && v > 0 ? v : fallback;
      };
      const wl_nm = num('fp-wl-num', 780.241);
      const L_mm = num('fp-l-num', 10);
      const R1_mm = num('fp-r1-num', 25);
      const R2_mm = num('fp-r2-num', 25);
      const Rm_pct = parseFloat(document.getElementById('fp-ref').value);

      document.getElementById('fp-ref-val').textContent = `${Rm_pct.toFixed(3)}%`;

      const g1 = 1 - L_mm / R1_mm;
      const g2 = 1 - L_mm / R2_mm;
      const prod = g1 * g2;
      const c = 299792458;
      const L_m = L_mm * 1e-3;
      const wl_m = wl_nm * 1e-9;

      const fsr_Hz = c / (2 * L_m);
      const Reff = Rm_pct / 100;
      const finesse = (Math.PI * Math.sqrt(Reff)) / Math.max(1e-7, 1 - Reff);
      const kappa_MHz = (fsr_Hz / finesse) / 1e6;

      document.getElementById('fp-g1g2').textContent = prod.toFixed(4);
      document.getElementById('fp-fsr').textContent = fsr_Hz >= 1e9 ? `${(fsr_Hz / 1e9).toFixed(2)} GHz` : `${(fsr_Hz / 1e6).toFixed(1)} MHz`;
      document.getElementById('fp-fin').textContent = Math.round(finesse).toLocaleString();
      document.getElementById('fp-kappa').textContent = kappa_MHz >= 1 ? `${kappa_MHz.toFixed(2)} MHz` : `${(kappa_MHz * 1000).toFixed(1)} kHz`;

      const badge = document.getElementById('fp-stab-badge');
      const beamSvg = document.getElementById('fp-beam-svg');

      if (prod > 0 && prod < 1) {
        const denom = Math.max(1e-9, Math.abs(g1 + g2 - 2 * prod));
        const zR_m = (L_m * Math.sqrt(prod * (1 - prod))) / denom;
        const z0_m = (L_m * g2 * (1 - g1)) / (g1 + g2 - 2 * prod);
        const w0_m = Math.sqrt((wl_m * zR_m) / Math.PI);
        const w0_um = w0_m * 1e6;
        const vMode_mm3 = (Math.PI / 4) * (w0_m * w0_m) * L_m * 1e9;

        document.getElementById('fp-w0').textContent = `${w0_um.toFixed(2)} μm`;
        document.getElementById('fp-vmode').textContent = vMode_mm3.toExponential(2);
        badge.style.color = 'var(--accent-emerald)';
        badge.textContent = `✓ 几何稳定腔 (0 < g₁g₂ < 1) · z_R = ${(zR_m * 1e3).toFixed(3)} mm${prod > 0.95 ? ' · 接近稳定边界' : ''}`;

        // Draw beam profile w(z)
        const upperPts = [];
        const lowerPts = [];
        const x0 = 65, x1 = 475, cy = 82;
        const wSamples = [];
        for (let i = 0; i <= 80; i++) {
          const z = (i / 80) * L_m;
          const wz = w0_m * Math.sqrt(1 + ((z - z0_m) / zR_m) ** 2);
          wSamples.push(wz);
        }
        const maxW = Math.max(...wSamples, w0_m * 1.1);
        wSamples.forEach((wz, i) => {
          const x = x0 + (i / 80) * (x1 - x0);
          const halfH = 14 + (wz / maxW) * 40;
          upperPts.push(`${x.toFixed(1)},${(cy - halfH).toFixed(1)}`);
          lowerPts.unshift(`${x.toFixed(1)},${(cy + halfH).toFixed(1)}`);
        });

        const waistX = Math.min(x1, Math.max(x0, x0 + (z0_m / L_m) * (x1 - x0)));
        beamSvg.innerHTML = `
          <path d="M ${upperPts.join(' L ')} L ${lowerPts.join(' L ')} Z" fill="var(--accent-cyan)" fill-opacity="0.2" stroke="var(--accent-cyan)" stroke-width="1.8"/>
          <line x1="${x0 - 15}" y1="${cy}" x2="${x1 + 15}" y2="${cy}" stroke="var(--text-muted)" stroke-dasharray="4 3" opacity="0.5"/>
          <line x1="${waistX.toFixed(1)}" y1="24" x2="${waistX.toFixed(1)}" y2="140" stroke="var(--accent-amber)" stroke-dasharray="3 2"/>
          <path d="M 52 24 L 64 28 Q 74 82 64 136 L 52 140 Z" fill="var(--accent-primary)" fill-opacity="0.35" stroke="var(--accent-cyan)" stroke-width="1.5"/>
          <path d="M 488 24 L 476 28 Q 466 82 476 136 L 488 140 Z" fill="var(--accent-primary)" fill-opacity="0.35" stroke="var(--accent-cyan)" stroke-width="1.5"/>
          <text x="${waistX.toFixed(1)}" y="18" text-anchor="middle" fill="var(--accent-amber)" font-size="10.5" font-family="var(--font-mono)">束腰 w₀ = ${w0_um.toFixed(1)} μm</text>
        `;
      } else {
        document.getElementById('fp-w0').textContent = '失稳发散';
        document.getElementById('fp-vmode').textContent = '--';
        badge.style.color = 'var(--accent-rose)';
        badge.textContent = '⚠ 几何非稳区 (g₁g₂ ≤ 0 或 ≥ 1，腔内光束多次反射后逃逸)';
        beamSvg.innerHTML = `<text x="270" y="88" text-anchor="middle" fill="var(--accent-rose)" font-size="13">当前腔长 L 与曲率半径组合处于几何非稳区，请减小 L 或调整 R₁, R₂</text>`;
      }

      // Draw (g1, g2) stability phase diagram for g1, g2 in [-1.5, 1.5]
      const gSvg = document.getElementById('fp-gdiagram-svg');
      const cx = 270, cy = 85, scX = 110, scY = 48;
      // Hyperbola g2 = 1/g1 in Q1 and Q3
      const hyp1 = [], hyp3 = [];
      for (let g = 0.67; g <= 1.5; g += 0.05) {
        hyp1.push(`${(cx + g * scX).toFixed(1)},${(cy - (1 / g) * scY).toFixed(1)}`);
        hyp3.push(`${(cx - g * scX).toFixed(1)},${(cy + (1 / g) * scY).toFixed(1)}`);
      }
      const px = Math.max(80, Math.min(460, cx + g1 * scX));
      const py = Math.max(12, Math.min(158, cy - g2 * scY));

      gSvg.innerHTML = `
        <line x1="90" y1="${cy}" x2="450" y2="${cy}" stroke="var(--border-strong)"/>
        <line x1="${cx}" y1="12" x2="${cx}" y2="158" stroke="var(--border-strong)"/>
        <polyline points="${hyp1.join(' ')}" fill="none" stroke="var(--accent-cyan)" stroke-width="1.6" stroke-dasharray="3 2"/>
        <polyline points="${hyp3.join(' ')}" fill="none" stroke="var(--accent-cyan)" stroke-width="1.6" stroke-dasharray="3 2"/>
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="6" fill="${prod > 0 && prod < 1 ? 'var(--accent-emerald)' : 'var(--accent-rose)'}" stroke="#fff" stroke-width="1.5"/>
        <text x="${px.toFixed(1)}" y="${(py - 10).toFixed(1)}" text-anchor="middle" fill="var(--accent-amber)" font-size="10" font-family="var(--font-mono)">(${g1.toFixed(2)}, ${g2.toFixed(2)})</text>
        <text x="446" y="${cy - 5}" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">g₁</text>
        <text x="${cx + 8}" y="22" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">g₂</text>
      `;
    }

    // 滑块 ↔ 数字框联动：滑块粗调写入数字框；数字框是计算的真实来源
    [['fp-l', 'fp-l-num'], ['fp-r1', 'fp-r1-num'], ['fp-r2', 'fp-r2-num'], ['fp-wl', 'fp-wl-num']].forEach(([sid, nid]) => {
      const sl = document.getElementById(sid), nu = document.getElementById(nid);
      nu.value = sl.value;
      sl.addEventListener('input', () => { nu.value = sl.value; calcFp(); });
      nu.addEventListener('input', () => { if (sid !== 'fp-wl') sl.value = nu.value; calcFp(); });
    });
    document.getElementById('fp-ref').addEventListener('input', calcFp);
    calcFp();
  }

  // =========================================================================
  // MODULE 2: Cavity QED Cooperativity & Vacuum Rabi Splitting Analyzer
  // =========================================================================
  function renderVrsAnalyzer(container) {
    container.innerHTML = `
      <div class="instrument-card inst-grid-2col">
        <div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
            <button class="btn" type="button" data-vp="16,2.8,6.06,1">F-P 光学腔</button>
            <button class="btn" type="button" data-vp="5.5,3.5,6.06,64">原子阵列 N=64</button>
            <button class="btn" type="button" data-vp="85,0.4,0.15,1">3D 超导腔</button>
          </div>
          <div class="ctrl-box">
            <div class="ctrl-label"><span>单光子耦合 g / 2π</span><span class="ctrl-val" id="vr-g-v">16.0 MHz</span></div>
            <input type="range" id="vr-g" min="0.5" max="140" step="0.5" value="16" style="width:100%;accent-color:var(--accent-cyan)" />
          </div>
          <div class="ctrl-box">
            <div class="ctrl-label"><span>腔场耗散率 κ / 2π</span><span class="ctrl-val" id="vr-k-v">2.8 MHz</span></div>
            <input type="range" id="vr-k" min="0.1" max="150" step="0.1" value="2.8" style="width:100%;accent-color:var(--accent-cyan)" />
          </div>
          <div class="ctrl-box">
            <div class="ctrl-label"><span>原子辐射率 γ / 2π</span><span class="ctrl-val" id="vr-gm-v">6.06 MHz</span></div>
            <input type="range" id="vr-gm" min="0.05" max="40" step="0.05" value="6.06" style="width:100%;accent-color:var(--accent-cyan)" />
          </div>
          <div class="ctrl-box">
            <div class="ctrl-label"><span>原子数 N</span><span class="ctrl-val" id="vr-n-v">1</span></div>
            <input type="range" id="vr-n" min="1" max="144" step="1" value="1" style="width:100%;accent-color:var(--accent-amber)" />
          </div>
          <button class="btn btn-primary" id="vr-export-csv" type="button" style="width:100%;justify-content:center">⬇ 导出透射光谱数据 (.csv)</button>
        </div>

        <div>
          <div class="metrics-6">
            <div class="m-tile"><span class="m-k">单原子协同 C₁</span><span class="m-v" id="vr-c1">--</span></div>
            <div class="m-tile"><span class="m-k">集体协同 C_N</span><span class="m-v" id="vr-cn">--</span></div>
            <div class="m-tile"><span class="m-k">拉比劈裂 2√Ng/2π</span><span class="m-v" id="vr-split">--</span></div>
          </div>
          <div class="plot-frame" style="margin-bottom:0">
            <strong style="font-size:13px;display:block;margin-bottom:8px">耦合原子-腔归一化透射谱 T(Δ) vs 空腔共振参考</strong>
            <svg id="vr-svg" viewBox="0 0 540 230" style="width:100%;height:auto"></svg>
          </div>
        </div>
      </div>
    `;

    let lastCsvRows = [];
    function updateVrs() {
      const g = parseFloat(document.getElementById('vr-g').value);
      const k = parseFloat(document.getElementById('vr-k').value);
      const gm = parseFloat(document.getElementById('vr-gm').value);
      const N = parseInt(document.getElementById('vr-n').value, 10);
      document.getElementById('vr-g-v').textContent = `${g.toFixed(1)} MHz`;
      document.getElementById('vr-k-v').textContent = `${k.toFixed(2)} MHz`;
      document.getElementById('vr-gm-v').textContent = `${gm.toFixed(2)} MHz`;
      document.getElementById('vr-n-v').textContent = `${N}`;

      const gEff = g * Math.sqrt(N);
      const C1 = (4 * g * g) / (k * gm);
      document.getElementById('vr-c1').textContent = C1 >= 100 ? C1.toExponential(2) : C1.toFixed(2);
      document.getElementById('vr-cn').textContent = (N * C1) >= 1000 ? (N * C1).toExponential(2) : (N * C1).toFixed(2);
      document.getElementById('vr-split').textContent = `${(2 * gEff).toFixed(1)} MHz`;

      const span = Math.max(2.6 * gEff, 2.2 * k, 18);
      const pts = [], barePts = [];
      lastCsvRows = ['Detuning_MHz,T_Coupled,T_Bare'];
      for (let i = 0; i <= 200; i++) {
        const d = -span + (2 * span * i) / 200;
        const tb = ((k / 2) ** 2) / (d * d + (k / 2) ** 2);
        const da = d * d + (gm / 2) ** 2;
        const re = k / 2 + (gEff * gEff * (gm / 2)) / da;
        const im = -d + (gEff * gEff * d) / da;
        const tc = ((k / 2) ** 2) / (re * re + im * im);
        lastCsvRows.push(`${d.toFixed(4)},${tc.toFixed(6)},${tb.toFixed(6)}`);
        const x = 40 + (i / 200) * 480;
        pts.push(`${x.toFixed(1)},${(20 + 180 * (1 - Math.min(1, tc))).toFixed(1)}`);
        barePts.push(`${x.toFixed(1)},${(20 + 180 * (1 - Math.min(1, tb))).toFixed(1)}`);
      }
      document.getElementById('vr-svg').innerHTML = `
        <line x1="40" y1="200" x2="520" y2="200" stroke="var(--border-strong)"/>
        <polyline points="${barePts.join(' ')}" fill="none" stroke="var(--text-muted)" stroke-dasharray="4 3" opacity="0.5"/>
        <polyline points="${pts.join(' ')}" fill="none" stroke="var(--accent-cyan)" stroke-width="2.3"/>
        <text x="40" y="220" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">-${span.toFixed(0)} MHz</text>
        <text x="280" y="220" text-anchor="middle" fill="var(--text-secondary)" font-size="10" font-family="var(--font-mono)">Δ/2π = 0</text>
        <text x="520" y="220" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">+${span.toFixed(0)} MHz</text>
      `;
    }

    ['vr-g', 'vr-k', 'vr-gm', 'vr-n'].forEach((id) => document.getElementById(id).addEventListener('input', updateVrs));
    container.querySelectorAll('[data-vp]').forEach((b) => {
      b.addEventListener('click', () => {
        const [g, k, gm, n] = b.dataset.vp.split(',');
        document.getElementById('vr-g').value = g;
        document.getElementById('vr-k').value = k;
        document.getElementById('vr-gm').value = gm;
        document.getElementById('vr-n').value = n;
        updateVrs();
      });
    });
    document.getElementById('vr-export-csv').addEventListener('click', () => {
      const blob = new Blob([lastCsvRows.join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'vacuum-rabi-spectrum.csv';
      a.click();
      showToast('✓ 已导出光谱 CSV');
    });
    updateVrs();
  }

  // =========================================================================
  // MODULE 3: Experimental Cavity Spectrum CSV Uploader & Curve Fitter
  // =========================================================================
  function renderTraceFitter(container) {
    container.innerHTML = `
      <div class="instrument-card">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:16px">
          <button class="btn btn-primary" id="gen-rabi-noise" type="button">🎲 生成带噪「真空拉比双峰」实验数据并自动拟合</button>
          <button class="btn" id="gen-lor-noise" type="button">🎲 生成带噪「空腔洛伦兹单峰」数据并拟合</button>
          <label class="btn btn-amber" style="cursor:pointer">
            📂 上传本地示波器/光谱 CSV (两列: 失谐MHz, 电压)
            <input type="file" id="csv-trace-upload" accept=".csv,.txt" style="display:none" />
          </label>
        </div>

        <div style="font-size:12px;color:var(--text-muted);margin:-6px 0 12px;line-height:1.55">
          说明：这是粗网格搜索（κ、g 各约 30 个候选值），假设共振在 Δ = 0、没有基线偏置、原子线宽 γ/2π 固定为 6 MHz，上传数据一律按双峰模型处理。只用于快速看一眼，正式结果请用自己的拟合代码。
        </div>
        <div class="metrics-6" id="fit-metrics"></div>
        <div class="plot-frame" style="margin-bottom:0">
          <strong style="font-size:13px;display:block;margin-bottom:6px">数据点（圆点）与网格搜索得到的最佳曲线（实线）</strong>
          <svg id="fit-svg" viewBox="0 0 640 240" style="width:100%;height:auto"></svg>
        </div>
      </div>
    `;

    function fitAndDraw(xs, ys, mode) {
      // Normalize y baseline/peak for robust fitting
      const maxY = Math.max(...ys, 1e-6);
      const minX = Math.min(...xs), maxX = Math.max(...xs);

      let bestErr = Infinity, bestParams = { g: 0, kappa: 4, amp: maxY };
      const gCandidates = mode === 'single' ? [0] : Array.from({ length: 32 }, (_, i) => (maxX - minX) * 0.04 + i * ((maxX - minX) * 0.36 / 32));
      const kCandidates = Array.from({ length: 28 }, (_, i) => (maxX - minX) * 0.02 + i * ((maxX - minX) * 0.25 / 28));

      const modelFn = (d, g, k, amp) => {
        const gm = 6.0;
        const da = d * d + (gm / 2) ** 2;
        const re = k / 2 + (g * g * (gm / 2)) / da;
        const im = -d + (g * g * d) / da;
        return amp * (((k / 2) ** 2) / (re * re + im * im));
      };

      gCandidates.forEach((g) => {
        kCandidates.forEach((k) => {
          // Optimal linear amplitude scaling
          let num = 0, den = 0;
          for (let i = 0; i < xs.length; i++) {
            const m = modelFn(xs[i], g, k, 1.0);
            num += ys[i] * m;
            den += m * m;
          }
          const amp = den > 0 ? num / den : maxY;
          let err = 0;
          for (let i = 0; i < xs.length; i++) {
            const diff = ys[i] - modelFn(xs[i], g, k, amp);
            err += diff * diff;
          }
          if (err < bestErr) {
            bestErr = err;
            bestParams = { g, kappa: k, amp };
          }
        });
      });

      const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
      const ssTot = ys.reduce((a, y) => a + (y - meanY) ** 2, 0) || 1;
      const r2 = Math.max(0, 1 - bestErr / ssTot);

      document.getElementById('fit-metrics').innerHTML = `
        <div class="m-tile"><span class="m-k">拟合腔线宽 κ_fit / 2π</span><span class="m-v">${bestParams.kappa.toFixed(2)} MHz</span></div>
        <div class="m-tile"><span class="m-k">拟合耦合强度 g_fit / 2π</span><span class="m-v">${bestParams.g.toFixed(2)} MHz</span></div>
        <div class="m-tile"><span class="m-k">拟合优度 R² (${xs.length} 采样点)</span><span class="m-v">${r2.toFixed(4)}</span></div>
      `;

      const plotMaxY = Math.max(maxY, bestParams.amp) * 1.12;
      const toX = (x) => 45 + ((x - minX) / Math.max(1e-6, maxX - minX)) * 570;
      const toY = (y) => 205 - (Math.max(0, y) / plotMaxY) * 175;

      const curvePts = [];
      for (let i = 0; i <= 180; i++) {
        const xv = minX + ((maxX - minX) * i) / 180;
        const yv = modelFn(xv, bestParams.g, bestParams.kappa, bestParams.amp);
        curvePts.push(`${toX(xv).toFixed(1)},${toY(yv).toFixed(1)}`);
      }
      const dots = xs.map((xv, idx) => `<circle cx="${toX(xv).toFixed(1)}" cy="${toY(ys[idx]).toFixed(1)}" r="2.6" fill="var(--accent-amber)" opacity="0.82"/>`).join('');

      document.getElementById('fit-svg').innerHTML = `
        <line x1="45" y1="205" x2="615" y2="205" stroke="var(--border-strong)"/>
        ${dots}
        <polyline points="${curvePts.join(' ')}" fill="none" stroke="var(--accent-cyan)" stroke-width="2.4"/>
        <text x="45" y="226" fill="var(--text-muted)" font-size="10.5" font-family="var(--font-mono)">${minX.toFixed(1)} MHz</text>
        <text x="330" y="226" text-anchor="middle" fill="var(--text-secondary)" font-size="10.5" font-family="var(--font-mono)">Detuning Δ/2π</text>
        <text x="615" y="226" text-anchor="end" fill="var(--text-muted)" font-size="10.5" font-family="var(--font-mono)">+${maxX.toFixed(1)} MHz</text>
      `;
    }

    function synth(gTrue, kTrue, mode) {
      const xs = [], ys = [];
      for (let i = 0; i < 85; i++) {
        const d = -35 + (70 * i) / 84;
        const da = d * d + 3.0 ** 2;
        const re = kTrue / 2 + (gTrue * gTrue * 3.0) / da;
        const im = -d + (gTrue * gTrue * d) / da;
        const clean = ((kTrue / 2) ** 2) / (re * re + im * im);
        const noisy = Math.max(0, clean + (Math.random() - 0.5) * 0.075);
        xs.push(d);
        ys.push(noisy);
      }
      fitAndDraw(xs, ys, mode);
    }

    document.getElementById('gen-rabi-noise').addEventListener('click', () => synth(13.5, 5.2, 'double'));
    document.getElementById('gen-lor-noise').addEventListener('click', () => synth(0, 6.4, 'single'));

    document.getElementById('csv-trace-upload').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const xs = [], ys = [];
        String(reader.result).split(/\r?\n/).forEach((line) => {
          const parts = line.trim().split(/[,;\t\s]+/);
          if (parts.length >= 2) {
            const x = parseFloat(parts[0]), y = parseFloat(parts[1]);
            if (!isNaN(x) && !isNaN(y)) { xs.push(x); ys.push(y); }
          }
        });
        if (xs.length >= 5) {
          fitAndDraw(xs, ys, 'double');
          showToast(`✓ 已导入并拟合 ${xs.length} 个实验数据点`);
        } else {
          showToast('未能解析足够的两列数值，请检查 CSV 格式');
        }
      };
      reader.readAsText(file);
    });

    synth(13.5, 5.2, 'double');
  }

  // =========================================================================
  // MODULE 4: Local Uploaded Codebase Mounter & Pyodide WASM / Web Runner
  // =========================================================================
  function renderLocalRunner(container, repo) {
    if (uploadedFiles.length === 0) {
      uploadedFiles = [
        { name: 'jaynes_cummings_dynamics.py', path: 'jaynes_cummings_dynamics.py', content: repo.samplePython || '' },
        {
          name: 'README.md',
          path: 'README.md',
          content: '# 本地代码库网页直跑容器\n\n1. 点击上方「📂 选择本地代码库文件夹」可直接把你电脑上的 Python / Web 代码库整目录载入左侧文件树。\n2. 选中任意 `.py` 文件点击「▶ 运行 Python (Pyodide WASM)」，无需任何后端服务器即可在网页内直接执行 NumPy / SciPy / Matplotlib 并渲染科研图像！\n3. 选中任意 `.html` 文件点击「🌐 预览 HTML 界面」，即可在右侧直接作为可视化应用运行！'
        }
      ];
      activeFileIndex = 0;
    }

    container.innerHTML = `
      <div class="instrument-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <label class="btn btn-amber" style="cursor:pointer">
              📂 选择本地代码库文件夹 (整库挂载)
              <input type="file" id="dir-upload-input" webkitdirectory directory multiple style="display:none" />
            </label>
            <label class="btn" style="cursor:pointer">
              📄 上传单个脚本 (.py / .html / .js)
              <input type="file" id="single-upload-input" multiple style="display:none" />
            </label>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn" id="preview-html-btn" type="button">🌐 以 Web 界面渲染当前 HTML</button>
            <button class="btn btn-primary" id="run-pyodide-btn" type="button">▶ 运行 Python (Pyodide NumPy/Matplotlib)</button>
          </div>
        </div>

        <div class="ide-split">
          <div class="file-tree-pane">
            <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);margin-bottom:8px">📁 代码库文件树 (<span id="file-count">${uploadedFiles.length}</span>)</div>
            <div id="file-tree-list"></div>
          </div>

          <div>
            <div style="font-family:var(--font-mono);font-size:11px;color:var(--accent-cyan);margin-bottom:6px" id="active-filename"></div>
            <textarea class="code-editor-area" id="code-editor"></textarea>
          </div>

          <div class="runner-output-pane" id="runner-output">
            <div style="color:#94a3b8">点右上角「▶ 运行 Python」在浏览器里执行当前文件（支持 <code>numpy</code>、<code>scipy</code>、<code>matplotlib</code> 等 Pyodide 自带的包；装不了需要编译的第三方包）。上传的文件只在本页内存里，不会传到服务器，刷新页面就没了。</div>
          </div>
        </div>
      </div>
    `;

    const editor = document.getElementById('code-editor');
    const nameLabel = document.getElementById('active-filename');

    function drawTree() {
      document.getElementById('file-count').textContent = uploadedFiles.length;
      const treeEl = document.getElementById('file-tree-list');
      treeEl.innerHTML = uploadedFiles.map((f, idx) => `
        <button class="tree-file-btn ${idx === activeFileIndex ? 'active' : ''}" data-fidx="${idx}" type="button" title="${escapeHtml(f.path)}">
          ${f.name.endsWith('.py') ? '🐍' : f.name.endsWith('.html') ? '🌐' : '📄'} ${escapeHtml(f.path)}
        </button>
      `).join('');

      treeEl.querySelectorAll('[data-fidx]').forEach((b) => {
        b.addEventListener('click', () => {
          uploadedFiles[activeFileIndex].content = editor.value;
          activeFileIndex = Number(b.dataset.fidx);
          loadActiveFile();
          drawTree();
        });
      });
    }

    function loadActiveFile() {
      const f = uploadedFiles[activeFileIndex];
      if (!f) return;
      nameLabel.textContent = `当前编辑：${f.path}`;
      editor.value = f.content || '';
    }

    editor.addEventListener('input', () => {
      if (uploadedFiles[activeFileIndex]) uploadedFiles[activeFileIndex].content = editor.value;
    });

    async function handleFileList(fileList) {
      const allowed = /\.(py|js|ts|html|css|json|md|txt|csv|jl|m)$/i;
      const arr = Array.from(fileList).filter((f) => allowed.test(f.name) && f.size < 1.5 * 1024 * 1024).slice(0, 60);
      if (!arr.length) {
        showToast('未检测到文本代码文件（支持 .py/.html/.js/.csv/.md 等）');
        return;
      }
      const readPromises = arr.map((f) => new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve({ name: f.name, path: f.webkitRelativePath || f.name, content: String(r.result) });
        r.readAsText(f);
      }));
      uploadedFiles = await Promise.all(readPromises);
      const pyIdx = uploadedFiles.findIndex((x) => x.name.endsWith('.py') || x.name.endsWith('.html'));
      activeFileIndex = pyIdx >= 0 ? pyIdx : 0;
      drawTree();
      loadActiveFile();
      showToast(`✓ 已成功挂载本地代码库（共 ${uploadedFiles.length} 个源码文件）`);
    }

    document.getElementById('dir-upload-input').addEventListener('change', (e) => handleFileList(e.target.files));
    document.getElementById('single-upload-input').addEventListener('change', (e) => handleFileList(e.target.files));

    document.getElementById('preview-html-btn').addEventListener('click', () => {
      const code = editor.value;
      const blob = new Blob([code], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      document.getElementById('runner-output').innerHTML = `
        <div style="font-size:11px;color:#34d399;margin-bottom:6px">✓ 本地 Web 界面沙盒已启动：</div>
        <iframe src="${url}" style="width:100%;height:375px;border:1px solid #334155;border-radius:10px;background:#fff"></iframe>
      `;
    });

    document.getElementById('run-pyodide-btn').addEventListener('click', async () => {
      const outEl = document.getElementById('runner-output');
      const code = editor.value;
      if (pyodideLoading) return;

      try {
        if (!pyodideInstance) {
          pyodideLoading = true;
          outEl.innerHTML = '<div style="color:#38bdf8">⏳ 首次运行需从 CDN 下载 Python 内核（Pyodide + NumPy + Matplotlib，约几十 MB），视网速需 10–60 秒；之后会走浏览器缓存。</div>';
          if (!window.loadPyodide) {
            await new Promise((resolve, reject) => {
              const s = document.createElement('script');
              s.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
              s.onload = resolve;
              s.onerror = reject;
              document.head.appendChild(s);
            });
          }
          pyodideInstance = await window.loadPyodide();
          await pyodideInstance.loadPackage(['numpy', 'matplotlib']);
          pyodideLoading = false;
        }

        outEl.innerHTML = '<div style="color:#fbbf24">⚙ 正在执行 Python 物理计算脚本...</div>';

        // Write all uploaded files into Pyodide virtual filesystem so multi-file local repos can `import` each other!
        // 保留相对目录结构（去掉最外层文件夹名），这样包内的 import 才能工作；同时在根目录放一份同名文件兼容平铺脚本
        uploadedFiles.forEach((f) => {
          try {
            const rel = String(f.path || f.name).split('/').slice(f.path && f.path.includes('/') ? 1 : 0).join('/') || f.name;
            const dir = rel.split('/').slice(0, -1).join('/');
            if (dir) pyodideInstance.FS.mkdirTree(dir);
            pyodideInstance.FS.writeFile(rel, f.content);
          } catch (e) {}
          try { pyodideInstance.FS.writeFile(f.name, f.content); } catch (e) {}
        });
        // 按脚本里的 import 自动加载 scipy 等 Pyodide 自带的包
        try { await pyodideInstance.loadPackagesFromImports(code); } catch (e) {}

        let stdoutBuf = '';
        pyodideInstance.setStdout({ batched: (str) => { stdoutBuf += str + '\n'; } });

        const wrappedCode = `
import matplotlib
matplotlib.use('AGG')
import matplotlib.pyplot as plt
import io, base64
plt.close('all')
_nexus_imgs = []
def _custom_show(*args, **kwargs):
    buf = io.BytesIO()
    plt.savefig(buf, format='png', bbox_inches='tight')
    buf.seek(0)
    _nexus_imgs.append(base64.b64encode(buf.read()).decode('ascii'))
    plt.close('all')
plt.show = _custom_show
` + '\n' + code + '\n_nexus_imgs';

        const imgsProxy = await pyodideInstance.runPythonAsync(wrappedCode);
        const imgs = imgsProxy && imgsProxy.toJs ? imgsProxy.toJs() : [];

        let resHtml = `<div style="color:#34d399;margin-bottom:8px">✓ 执行成功</div>`;
        if (stdoutBuf.trim()) {
          resHtml += `<pre style="margin:0 0 10px;padding:10px;background:#0d1526;border-radius:8px;white-space:pre-wrap;color:#e2e8f0">${escapeHtml(stdoutBuf)}</pre>`;
        }
        imgs.forEach((b64) => {
          resHtml += `<img src="data:image/png;base64,${b64}" alt="Matplotlib Output" style="max-width:100%;border-radius:10px;border:1px solid #334155;margin-top:6px" />`;
        });
        outEl.innerHTML = resHtml;
      } catch (err) {
        pyodideLoading = false;
        outEl.innerHTML = `<div style="color:#fb7185;white-space:pre-wrap">执行异常或当前离线无法拉取 Pyodide WASM 运行时：\n${escapeHtml(err.message || String(err))}</div>`;
      }
    });

    drawTree();
    loadActiveFile();
  }

  // =========================================================================
  // MODULE 5: Mounted External / Sub-Folder Codebase Slot
  // =========================================================================
  function renderExternalSlot(container, repo) {
    const url = repo.entryUrl || './repos/sample-custom-tool/index.html';
    container.innerHTML = `
      <div class="instrument-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
          <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted)">
            挂载入口路径：<code style="color:var(--accent-cyan)">${escapeHtml(url)}</code>
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn" id="change-slot-url-btn" type="button">✎ 修改挂载代码库路径</button>
            <a class="btn btn-primary" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">独立全屏打开 ↗</a>
          </div>
        </div>
        <iframe src="${escapeHtml(url)}" style="width:100%;height:460px;border:1px solid var(--border-strong);border-radius:14px;background:#0b1222" title="${escapeHtml(repo.name)}"></iframe>
      </div>
    `;

    document.getElementById('change-slot-url-btn').addEventListener('click', () => {
      const next = window.prompt('输入该代码库的入口路径（如 ./repos/my-new-repo/index.html 或独立 GitHub Pages 链接）：', url);
      if (next && next.trim()) {
        repo.entryUrl = next.trim();
        saveRepos();
        renderActiveStage();
        showToast('✓ 代码库挂载入口已更新');
      }
    });
  }

  function exportManifestJs() {
    const code = `// Auto-exported Multi-Codebase Manifest — Replace research/lab-tools/assets/repos-manifest.js\n(function () {\n  window.LAB_REPOS_MANIFEST = ${JSON.stringify(repos, null, 2)};\n})();\n`;
    const blob = new Blob([code], { type: 'application/javascript;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'repos-manifest.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('✓ 已导出 repos-manifest.js 配置文件');
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(localStorage.getItem(THEME_KEY) || 'observatory');
    document.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.themeVal)));

    renderRepoDock();
    renderActiveStage();

    document.getElementById('repo-search').addEventListener('input', (e) => {
      searchFilter = e.target.value;
      renderRepoDock();
    });

    const backdrop = document.getElementById('modal-backdrop');
    const regModal = document.getElementById('register-repo-modal');
    const protoModal = document.getElementById('protocol-modal');
    const closeAll = () => { backdrop.classList.remove('open'); regModal.classList.remove('open'); protoModal.classList.remove('open'); };

    document.getElementById('open-register-btn').addEventListener('click', () => {
      backdrop.classList.add('open');
      regModal.classList.add('open');
    });

    document.getElementById('register-repo-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const newRepo = {
        id: 'repo-' + Date.now(),
        slug: document.getElementById('rr-slug').value.trim() || 'custom-repo',
        name: document.getElementById('rr-name').value.trim(),
        category: document.getElementById('rr-cat').value.trim() || '本地代码库',
        lang: document.getElementById('rr-lang').value.trim() || 'Web / Python',
        status: 'ready',
        version: 'v1.0',
        builtinType: 'external-slot',
        entryUrl: document.getElementById('rr-url').value.trim() || './repos/sample-custom-tool/index.html',
        desc: document.getElementById('rr-desc').value.trim() || '自定义挂载实验代码库。',
        isCustomSlot: true
      };
      repos.push(newRepo);
      activeRepoId = newRepo.id;
      saveRepos();
      e.target.reset();
      closeAll();
      renderRepoDock();
      renderActiveStage();
      showToast('✓ 已注册新代码库卡片（可点击顶栏导出配置持久化）');
    });

    document.getElementById('export-manifest-btn').addEventListener('click', exportManifestJs);
    backdrop.addEventListener('click', closeAll);
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeAll));
  });
})();
