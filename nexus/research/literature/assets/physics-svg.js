/**
 * CavityQED Pulse — Bespoke Quantum Optics & Cavity QED Vector Schematics
 * 100% crisp inline SVG diagrams tailored to specific physical architectures.
 * Eliminates broken images and mismatched AI thumbnails criticized in generic tools.
 */
(function () {
  const SCHEMATICS = {
    // 0. Plain two-mirror Fabry-Perot cavity: fundamental mode envelope + one higher-order transverse mode
    'fp-cavity': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <defs>
          <linearGradient id="fpm-${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="var(--accent-cyan)" stop-opacity="0.75"/>
            <stop offset="100%" stop-color="var(--accent-primary)" stop-opacity="0.35"/>
          </linearGradient>
        </defs>
        <line x1="14" y1="80" x2="226" y2="80" stroke="var(--text-muted)" stroke-width="0.8" stroke-dasharray="4 3" opacity="0.5"/>
        <!-- higher-order mode: wider envelope -->
        <path d="M 38 34 Q 120 70 202 34 L 202 126 Q 120 90 38 126 Z" fill="var(--accent-amber)" fill-opacity="0.08" stroke="var(--accent-amber)" stroke-width="1" stroke-dasharray="3 2" opacity="0.8"/>
        <!-- fundamental mode envelope -->
        <path d="M 38 52 Q 120 76 202 52 L 202 108 Q 120 84 38 108 Z" fill="var(--accent-cyan)" fill-opacity="0.2" stroke="var(--accent-cyan)" stroke-width="1.5" class="svg-pulse-slow"/>
        <!-- mirrors -->
        <path d="M 22 24 L 36 28 Q 48 80 36 132 L 22 136 Z" fill="url(#fpm-${uid})" stroke="var(--accent-cyan)" stroke-width="1.4"/>
        <path d="M 218 24 L 204 28 Q 192 80 204 132 L 218 136 Z" fill="url(#fpm-${uid})" stroke="var(--accent-cyan)" stroke-width="1.4"/>
        <line x1="120" y1="70" x2="120" y2="90" stroke="var(--accent-amber)" stroke-width="1"/>
        <text x="120" y="152" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">Fabry-Pérot cavity · transverse modes</text>
      </svg>`,

    // 1. Fabry-Perot Optical Cavity + 2D Rydberg Atom Array with Blockade Shells
    'rydberg-cavity': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <defs>
          <radialGradient id="mode-${uid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="var(--accent-cyan)" stop-opacity="0.34"/>
            <stop offset="70%" stop-color="var(--accent-primary)" stop-opacity="0.11"/>
            <stop offset="100%" stop-color="var(--accent-primary)" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="mirror-${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="var(--accent-cyan)" stop-opacity="0.75"/>
            <stop offset="100%" stop-color="var(--accent-primary)" stop-opacity="0.35"/>
          </linearGradient>
        </defs>
        <!-- Gaussian waist envelope -->
        <path d="M 34 38 Q 120 66 206 38 L 206 122 Q 120 94 34 122 Z" fill="url(#mode-${uid})" class="svg-pulse-slow"/>
        <!-- Standing wave nodes -->
        <path d="M 36 80 Q 57 52 78 80 T 120 80 T 162 80 T 204 80" fill="none" stroke="var(--accent-cyan)" stroke-width="1.3" stroke-dasharray="3 2" opacity="0.65"/>
        <path d="M 36 80 Q 57 108 78 80 T 120 80 T 162 80 T 204 80" fill="none" stroke="var(--accent-amber)" stroke-width="1.1" opacity="0.5"/>
        <!-- Left & Right High-Finesse Concave Mirrors -->
        <path d="M 22 28 L 36 32 Q 46 80 36 128 L 22 132 Z" fill="url(#mirror-${uid})" stroke="var(--accent-cyan)" stroke-width="1.4"/>
        <path d="M 218 28 L 204 32 Q 194 80 204 128 L 218 132 Z" fill="url(#mirror-${uid})" stroke="var(--accent-cyan)" stroke-width="1.4"/>
        <!-- Rydberg Blockade Spheres -->
        <circle cx="96" cy="72" r="21" fill="var(--accent-amber)" fill-opacity="0.12" stroke="var(--accent-amber)" stroke-width="1.1" stroke-dasharray="3 2" class="svg-breathe"/>
        <circle cx="144" cy="86" r="21" fill="var(--accent-amber)" fill-opacity="0.12" stroke="var(--accent-amber)" stroke-width="1.1" stroke-dasharray="3 2" class="svg-breathe"/>
        <!-- Optical Tweezer Beams & Trapped Atoms -->
        ${[76, 96, 120, 144, 164].map((x, idx) => {
          const y = idx % 2 === 0 ? 86 : 72;
          const isRyd = idx === 1 || idx === 3;
          return `
            <line x1="${x}" y1="22" x2="${x}" y2="138" stroke="var(--accent-rose)" stroke-width="0.8" opacity="0.28"/>
            <circle cx="${x}" cy="${y}" r="${isRyd ? 4.8 : 3.4}" fill="${isRyd ? 'var(--accent-amber)' : 'var(--accent-cyan)'}"/>
          `;
        }).join('')}
        <!-- Rydberg dipole interaction arc -->
        <path d="M 96 72 Q 120 48 144 86" fill="none" stroke="var(--accent-amber)" stroke-width="1.5"/>
        <text x="120" y="20" text-anchor="middle" fill="var(--text-muted)" font-size="9" font-family="var(--font-mono)">V_Ryd + g(a†σ⁻ + aσ⁺)</text>
      </svg>`,

    // 2. Parallel Cavity Array Microscope (Intra-cavity lenses + multi-mode single-atom addressing)
    'cavity-microscope': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <defs>
          <linearGradient id="beam-${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent-cyan)" stop-opacity="0.45"/>
            <stop offset="50%" stop-color="var(--accent-amber)" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="var(--accent-cyan)" stop-opacity="0.45"/>
          </linearGradient>
        </defs>
        <!-- Top & Bottom Planar Cavity Mirrors -->
        <rect x="34" y="18" width="172" height="7" rx="2" fill="var(--accent-cyan)" fill-opacity="0.35" stroke="var(--accent-cyan)" stroke-width="1.2"/>
        <rect x="34" y="135" width="172" height="7" rx="2" fill="var(--accent-cyan)" fill-opacity="0.35" stroke="var(--accent-cyan)" stroke-width="1.2"/>
        <!-- Intra-cavity Lens Pair -->
        <ellipse cx="120" cy="48" rx="76" ry="7" fill="var(--accent-primary)" fill-opacity="0.18" stroke="var(--accent-primary)" stroke-width="1.1"/>
        <ellipse cx="120" cy="112" rx="76" ry="7" fill="var(--accent-primary)" fill-opacity="0.18" stroke="var(--accent-primary)" stroke-width="1.1"/>
        <!-- Parallel Isolated Cavity Modes Focusing onto Single Atoms -->
        ${[58, 89, 120, 151, 182].map((x, i) => `
          <polygon points="${x - 8},25 ${x + 8},25 ${x + 2},80 ${x + 8},135 ${x - 8},135 ${x - 2},80" fill="url(#beam-${uid})" opacity="${0.55 + (i % 2) * 0.25}"/>
          <circle cx="${x}" cy="80" r="3.8" fill="${i === 2 ? 'var(--accent-amber)' : 'var(--accent-cyan)'}" stroke="var(--bg-card)" stroke-width="1"/>
        `).join('')}
        <text x="120" y="154" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">500+ Parallel Cavity Modes</text>
      </svg>`,

    // 3. Fiber-Integrated Microcavity & Evanescent Atomic Array
    'fiber-cavity': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <!-- Optical Fiber Cladding Left & Right -->
        <rect x="10" y="68" width="52" height="24" rx="3" fill="var(--accent-primary)" fill-opacity="0.22" stroke="var(--accent-cyan)" stroke-width="1.3"/>
        <rect x="178" y="68" width="52" height="24" rx="3" fill="var(--accent-primary)" fill-opacity="0.22" stroke="var(--accent-cyan)" stroke-width="1.3"/>
        <!-- Dielectric Bragg Mirror Coatings on Fiber Tips -->
        <path d="M 62 66 Q 70 80 62 94" fill="none" stroke="var(--accent-amber)" stroke-width="2.4"/>
        <path d="M 178 66 Q 170 80 178 94" fill="none" stroke="var(--accent-amber)" stroke-width="2.4"/>
        <!-- Standing Wave Mode Between Fiber End-Facets -->
        <ellipse cx="120" cy="80" rx="54" ry="16" fill="var(--accent-cyan)" fill-opacity="0.16" class="svg-pulse-slow"/>
        <path d="M 66 80 C 78 60, 90 100, 102 80 C 114 60, 126 100, 138 80 C 150 60, 162 100, 174 80" fill="none" stroke="var(--accent-cyan)" stroke-width="1.4"/>
        <!-- Site-Addressed Tweezer Beams & Atoms -->
        ${[84, 102, 120, 138, 156].map((x, idx) => `
          <path d="M ${x - 5} 30 L ${x} 76 L ${x + 5} 30" fill="var(--accent-amber)" fill-opacity="${idx === 2 ? '0.34' : '0.12'}"/>
          <circle cx="${x}" cy="80" r="${idx === 2 ? 4.6 : 3.3}" fill="${idx === 2 ? 'var(--accent-amber)' : 'var(--text-primary)'}"/>
        `).join('')}
        <text x="120" y="132" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">Fiber-FP Microcavity · Programmable gᵢ</text>
      </svg>`,

    // 4. Dual-Node Optical Cavity Quantum Network & Photon Bell-State Interference
    'quantum-network': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <!-- Node A Cavity -->
        <g transform="translate(18, 42)">
          <path d="M 6 10 Q 14 36 6 62" fill="none" stroke="var(--accent-cyan)" stroke-width="2.5"/>
          <path d="M 54 10 Q 46 36 54 62" fill="none" stroke="var(--accent-cyan)" stroke-width="2.5"/>
          <ellipse cx="30" cy="36" rx="20" ry="11" fill="var(--accent-cyan)" fill-opacity="0.2"/>
          <circle cx="24" cy="36" r="3.5" fill="var(--accent-amber)"/>
          <circle cx="36" cy="36" r="3.5" fill="var(--accent-cyan)"/>
          <text x="30" y="78" text-anchor="middle" fill="var(--text-muted)" font-size="8" font-family="var(--font-mono)">Node A</text>
        </g>
        <!-- Node B Cavity -->
        <g transform="translate(162, 42)">
          <path d="M 6 10 Q 14 36 6 62" fill="none" stroke="var(--accent-cyan)" stroke-width="2.5"/>
          <path d="M 54 10 Q 46 36 54 62" fill="none" stroke="var(--accent-cyan)" stroke-width="2.5"/>
          <ellipse cx="30" cy="36" rx="20" ry="11" fill="var(--accent-cyan)" fill-opacity="0.2"/>
          <circle cx="24" cy="36" r="3.5" fill="var(--accent-cyan)"/>
          <circle cx="36" cy="36" r="3.5" fill="var(--accent-amber)"/>
          <text x="30" y="78" text-anchor="middle" fill="var(--text-muted)" font-size="8" font-family="var(--font-mono)">Node B</text>
        </g>
        <!-- Central 50:50 Beamsplitter & Photon Wavepackets -->
        <line x1="74" y1="78" x2="166" y2="78" stroke="var(--accent-amber)" stroke-width="1.4" stroke-dasharray="4 3"/>
        <rect x="111" y="69" width="18" height="18" transform="rotate(45 120 78)" fill="var(--accent-primary)" fill-opacity="0.25" stroke="var(--accent-cyan)" stroke-width="1.3"/>
        <!-- Detectors -->
        <path d="M 113 32 A 7 7 0 0 1 127 32 Z" fill="var(--accent-amber)"/>
        <line x1="120" y1="65" x2="120" y2="33" stroke="var(--accent-amber)" stroke-width="1.2" stroke-dasharray="2 2"/>
        <!-- Entanglement Arc -->
        <path d="M 48 44 Q 120 6 192 44" fill="none" stroke="var(--accent-cyan)" stroke-width="1.4" class="svg-pulse-slow"/>
        <text x="120" y="142" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">|Ψ⁺⟩ = (|↑↓⟩ + |↓↑⟩)/√2</text>
      </svg>`,

    // 5. Trapped-Ion Register Coupled to Tilted Optical Resonator
    'ion-cavity': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <!-- RF Paul Trap Blade Electrodes -->
        <line x1="32" y1="44" x2="208" y2="44" stroke="var(--text-muted)" stroke-width="3" stroke-linecap="round" opacity="0.45"/>
        <line x1="32" y1="116" x2="208" y2="116" stroke="var(--text-muted)" stroke-width="3" stroke-linecap="round" opacity="0.45"/>
        <!-- Tilted High-Finesse Optical Cavity Axis -->
        <g transform="rotate(-18 120 80)">
          <path d="M 26 62 Q 36 80 26 98" fill="none" stroke="var(--accent-cyan)" stroke-width="3"/>
          <path d="M 214 62 Q 204 80 214 98" fill="none" stroke="var(--accent-cyan)" stroke-width="3"/>
          <ellipse cx="120" cy="80" rx="86" ry="13" fill="var(--accent-cyan)" fill-opacity="0.18" class="svg-pulse-slow"/>
        </g>
        <!-- 10-Ion Linear Coulomb Crystal -->
        ${Array.from({ length: 10 }, (_, i) => {
          const x = 57 + i * 14;
          const active = i === 4 || i === 5;
          return `<circle cx="${x}" cy="80" r="${active ? 4.3 : 2.9}" fill="${active ? 'var(--accent-amber)' : 'var(--accent-cyan)'}"/>`;
        }).join('')}
        <!-- Cavity Photon Extraction Arrow -->
        <path d="M 205 52 L 228 44" stroke="var(--accent-amber)" stroke-width="1.8" marker-end="none"/>
        <circle cx="224" cy="46" r="3" fill="var(--accent-amber)" class="svg-breathe"/>
        <text x="120" y="144" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">10-Ion Crystal · Cavity Raman Mapping</text>
      </svg>`,

    // 6. 3D Circuit QED & Bosonic Schrödinger Cat Wigner Function
    'bosonic-cat': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <defs>
          <radialGradient id="lobeA-${uid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="var(--accent-cyan)" stop-opacity="0.85"/>
            <stop offset="100%" stop-color="var(--accent-cyan)" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="lobeB-${uid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="var(--accent-amber)" stop-opacity="0.85"/>
            <stop offset="100%" stop-color="var(--accent-amber)" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <!-- Phase Space Axes (Re α, Im α) -->
        <circle cx="120" cy="76" r="54" fill="var(--accent-primary)" fill-opacity="0.07" stroke="var(--border-strong)" stroke-width="1.1"/>
        <line x1="56" y1="76" x2="184" y2="76" stroke="var(--text-muted)" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.5"/>
        <line x1="120" y1="16" x2="120" y2="134" stroke="var(--text-muted)" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.5"/>
        <!-- Coherent State Lobes |+α⟩ and |-α⟩ -->
        <circle cx="84" cy="76" r="20" fill="url(#lobeA-${uid})" class="svg-breathe"/>
        <circle cx="156" cy="76" r="20" fill="url(#lobeA-${uid})" class="svg-breathe"/>
        <!-- Wigner Quantum Interference Fringes at Origin -->
        ${[-12, -6, 0, 6, 12].map((dy, idx) => `
          <line x1="108" y1="${76 + dy}" x2="132" y2="${76 + dy}" stroke="${idx % 2 === 0 ? 'var(--accent-amber)' : 'var(--accent-cyan)'}" stroke-width="2.4" stroke-linecap="round" opacity="0.85"/>
        `).join('')}
        <text x="84" y="106" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">|-α⟩</text>
        <text x="156" y="106" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">|+α⟩</text>
        <text x="120" y="148" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">Bosonic Cat Qubit · W(α) Parity</text>
      </svg>`,

    // 7. Nanophotonic Crystal Nanobeam Cavity with Defect Emitter
    'photonic-crystal': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <defs>
          <radialGradient id="evan-${uid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="var(--accent-amber)" stop-opacity="0.55"/>
            <stop offset="55%" stop-color="var(--accent-cyan)" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="var(--accent-cyan)" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <!-- Localized Nanocavity Evanescent Mode Field -->
        <ellipse cx="120" cy="80" rx="46" ry="34" fill="url(#evan-${uid})" class="svg-pulse-slow"/>
        <!-- Dielectric Nanobeam Waveguide -->
        <rect x="16" y="65" width="208" height="30" rx="6" fill="var(--accent-primary)" fill-opacity="0.24" stroke="var(--accent-cyan)" stroke-width="1.4"/>
        <!-- Tapered Photonic Crystal Air Holes -->
        ${[-84, -66, -50, -35, -22, 22, 35, 50, 66, 84].map((dx) => {
          const r = Math.min(7.5, 3.6 + Math.abs(dx) * 0.05);
          return `<ellipse cx="${120 + dx}" cy="80" rx="${r * 0.72}" ry="${r}" fill="var(--bg-card)" stroke="var(--accent-cyan)" stroke-width="1"/>`;
        }).join('')}
        <!-- Quantum Emitter / Molecular Defect at Field Maximum -->
        <circle cx="120" cy="80" r="5" fill="var(--accent-amber)"/>
        <path d="M 112 52 L 120 72 L 128 52" fill="none" stroke="var(--accent-amber)" stroke-width="1.3"/>
        <text x="120" y="138" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">PhC Nanocavity · V_mode &lt; (λ/n)³</text>
      </svg>`,

    // 8. Cavity Spin Squeezing on the Collective Bloch Sphere
    'spin-squeezing': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <!-- Bloch Sphere Wireframe -->
        <circle cx="120" cy="78" r="50" fill="var(--accent-cyan)" fill-opacity="0.07" stroke="var(--accent-cyan)" stroke-width="1.3"/>
        <ellipse cx="120" cy="78" rx="50" ry="16" fill="none" stroke="var(--text-muted)" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.55"/>
        <ellipse cx="120" cy="78" rx="16" ry="50" fill="none" stroke="var(--text-muted)" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.4"/>
        <!-- Sheared Spin-Squeezed Uncertainty Ellipse -->
        <g transform="translate(120, 78) rotate(-32)">
          <ellipse cx="0" cy="0" rx="34" ry="5.5" fill="var(--accent-amber)" fill-opacity="0.32" stroke="var(--accent-amber)" stroke-width="1.7" class="svg-breathe"/>
          <circle cx="0" cy="0" r="3" fill="var(--accent-amber)"/>
        </g>
        <!-- Mean Spin Vector J -->
        <line x1="120" y1="78" x2="120" y2="22" stroke="var(--accent-cyan)" stroke-width="1.4" stroke-dasharray="2 2"/>
        <text x="120" y="146" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">H = χŜ_z² · Wineland ξ² &lt; 1</text>
      </svg>`,

    // 9. Cavity-Mediated All-to-All Many-Body Spin Interactions / XYZ / Spin Liquid
    'many-body-xyz': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <!-- Cavity Mirrors Framing the Many-Body Ensemble -->
        <path d="M 24 30 Q 36 80 24 130" fill="none" stroke="var(--accent-cyan)" stroke-width="2.4"/>
        <path d="M 216 30 Q 204 80 216 130" fill="none" stroke="var(--accent-cyan)" stroke-width="2.4"/>
        <!-- Long-Range Photon-Mediated Coupling Web -->
        <path d="M 68 58 Q 120 26 172 58" fill="none" stroke="var(--accent-amber)" stroke-width="1.3" opacity="0.75"/>
        <path d="M 68 58 Q 120 116 146 102" fill="none" stroke="var(--accent-cyan)" stroke-width="1.2" opacity="0.65"/>
        <path d="M 94 102 Q 134 42 172 58" fill="none" stroke="var(--accent-cyan)" stroke-width="1.2" opacity="0.65"/>
        <path d="M 68 58 L 94 102 L 146 102 L 172 58 Z" fill="var(--accent-primary)" fill-opacity="0.1" stroke="var(--accent-primary)" stroke-width="1" stroke-dasharray="3 2"/>
        <!-- Interacting Spin Sites with Spin Arrows -->
        ${[
          { x: 68, y: 58, dy: -11, col: 'var(--accent-amber)' },
          { x: 120, y: 76, dy: 11, col: 'var(--accent-cyan)' },
          { x: 172, y: 58, dy: -11, col: 'var(--accent-amber)' },
          { x: 94, y: 102, dy: 11, col: 'var(--accent-cyan)' },
          { x: 146, y: 102, dy: -11, col: 'var(--accent-amber)' }
        ].map((s) => `
          <line x1="${s.x}" y1="${s.y - s.dy}" x2="${s.x}" y2="${s.y + s.dy}" stroke="${s.col}" stroke-width="2" stroke-linecap="round"/>
          <circle cx="${s.x}" cy="${s.y}" r="4.5" fill="${s.col}"/>
        `).join('')}
        <text x="120" y="145" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">H_XYZ = ∑ᵢⱼ (JₓSᵢˣSⱼˣ + JᵧSᵢʸSⱼʸ + J_zSᵢᶻSⱼᶻ)</text>
      </svg>`,

    // 10. Dicke Superradiance & Squeezed Superradiant Laser Emission
    'superradiant-laser': (uid) => `
      <svg viewBox="0 0 240 160" class="phys-svg" aria-hidden="true">
        <!-- Collective Dicke Ladder Levels on Left -->
        ${[36, 58, 80, 102, 124].map((y, idx) => `
          <line x1="36" y1="${y}" x2="86" y2="${y}" stroke="var(--accent-cyan)" stroke-width="${idx === 2 ? 2.2 : 1.3}" opacity="${0.5 + idx * 0.1}"/>
        `).join('')}
        <!-- Collective Cascade Arrow -->
        <path d="M 61 38 L 61 120" stroke="var(--accent-amber)" stroke-width="2" stroke-dasharray="3 2"/>
        <polygon points="56,115 66,115 61,124" fill="var(--accent-amber)"/>
        <text x="61" y="26" text-anchor="middle" fill="var(--text-muted)" font-size="8" font-family="var(--font-mono)">|J, M⟩</text>
        <!-- Bad-Cavity Output Mirror & Squeezed Coherent Wavetrain -->
        <path d="M 114 36 Q 106 80 114 124" fill="none" stroke="var(--accent-cyan)" stroke-width="2.6"/>
        <path d="M 122 80 Q 134 52 146 80 T 170 80 T 194 80 T 218 80" fill="none" stroke="var(--accent-amber)" stroke-width="2.1" class="svg-pulse-slow"/>
        <ellipse cx="170" cy="80" rx="48" ry="18" fill="var(--accent-amber)" fill-opacity="0.11"/>
        <text x="166" y="138" text-anchor="middle" fill="var(--text-muted)" font-size="8.5" font-family="var(--font-mono)">Γ_col ∝ N²γ · Squeezed Lasing</text>
      </svg>`
  };

  let counter = 0;
  window.renderPhysicsSchematic = function (type) {
    counter += 1;
    const fn = SCHEMATICS[type] || SCHEMATICS['fp-cavity'];
    return fn('s' + counter);
  };
  window.PHYSICS_SCHEMATIC_KEYS = Object.keys(SCHEMATICS);
})();
