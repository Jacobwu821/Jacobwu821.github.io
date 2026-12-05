/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — KaTeX Renderer, Atomic Math Excerpt,
                                       & Bi-Directional [[WikiLink]] Parser
   ========================================================================== */

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const GREEK_MAP = {
  '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\delta': 'δ',
  '\\epsilon': 'ε', '\\varepsilon': 'ε', '\\zeta': 'ζ', '\\eta': 'η',
  '\\theta': 'θ', '\\lambda': 'λ', '\\mu': 'μ', '\\nu': 'ν',
  '\\xi': 'ξ', '\\pi': 'π', '\\rho': 'ρ', '\\sigma': 'σ',
  '\\tau': 'τ', '\\phi': 'φ', '\\varphi': 'φ', '\\chi': 'χ',
  '\\psi': 'ψ', '\\omega': 'ω', '\\Gamma': 'Γ', '\\Delta': 'Δ',
  '\\Theta': 'Θ', '\\Lambda': 'Λ', '\\Pi': 'Π', '\\Sigma': 'Σ',
  '\\Phi': 'Φ', '\\Psi': 'Ψ', '\\Omega': 'Ω',
  '\\times': '×', '\\cdot': '·', '\\sim': '∼', '\\approx': '≈',
  '\\leq': '≤', '\\geq': '≥', '\\neq': '≠', '\\infty': '∞',
  '\\partial': '∂', '\\nabla': '∇', '\\sum': '∑', '\\int': '∫',
  '\\sqrt': '√', '\\to': '→', '\\rightarrow': '→', '\\pm': '±',
  '\\ll': '≪', '\\gg': '≫', '\\propto': '∝', '\\in': '∈',
};

function offlineMathFallback(tex) {
  let s = escapeHtml(tex.trim());
  for (const [k, v] of Object.entries(GREEK_MAP)) {
    s = s.split(k).join(v);
  }
  s = s.replace(/\\(?:mathrm|text|operatorname|mathbf|mathcal|mathbb)\{([^}]+)\}/g, '$1');
  s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)');
  s = s.replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>');
  s = s.replace(/\^([A-Za-z0-9⊤])/g, '<sup>$1</sup>');
  s = s.replace(/_\{([^}]+)\}/g, '<sub>$1</sub>');
  s = s.replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>');
  s = s.replace(/\\left|\\right|\\!|\\,|\\;/g, '');
  return `<span class="math-fallback">${s}</span>`;
}

export function renderLatex(tex, displayMode = false) {
  const clean = (tex || '').trim();
  if (!clean) return '';
  if (typeof window !== 'undefined' && window.katex && typeof window.katex.renderToString === 'function') {
    try {
      return window.katex.renderToString(clean, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return offlineMathFallback(clean);
    }
  }
  return offlineMathFallback(clean);
}

/**
 * Resolves a [[WikiLink]] label against current nodes (matching shortTitle or title).
 */
export function resolveWikiTarget(label, nodes = []) {
  const q = (label || '').trim().toLowerCase();
  if (!q) return null;
  return (
    nodes.find((n) => (n.shortTitle || '').toLowerCase() === q) ||
    nodes.find((n) => (n.title || '').toLowerCase() === q) ||
    nodes.find(
      (n) =>
        (n.shortTitle || '').toLowerCase().includes(q) ||
        (n.title || '').toLowerCase().includes(q)
    ) ||
    null
  );
}

function formatPlainSegment(raw, nodes = null) {
  let html = escapeHtml(raw);
  // Render [[WikiLink]] chips
  html = html.replace(/\[\[([^\]]+?)\]\]/g, (_, inner) => {
    const label = inner.trim();
    const matched = nodes ? resolveWikiTarget(label, nodes) : null;
    if (matched) {
      return `<button type="button" class="wikilink-chip" data-wiki-id="${escapeHtml(matched.id)}" title="跳转至：${escapeHtml(matched.title)}">⟡ ${escapeHtml(label)}</button>`;
    }
    return `<button type="button" class="wikilink-chip" data-wiki-create="${escapeHtml(label)}" title="点击新建并关联「${escapeHtml(label)}」">+ ${escapeHtml(label)}</button>`;
  });
  // Bold & inline code
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/`([^`\n]+)`/g, '<code style="font-family:var(--font-mono);font-size:0.9em;padding:1px 5px;border-radius:4px;background:var(--bg-surface-muted);">$1</code>');
  return html;
}

/**
 * Renders prose containing `$...$`, `$$...$$`, `**bold**`, and `[[WikiLinks]]`.
 */
export function renderMathText(text = '', nodes = null) {
  if (!text) return '';
  const str = String(text);
  const regex = /(\$\$[\s\S]+?\$\$|\$(?:\\.|[^$\n])+?\$)/g;
  let result = '';
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(str)) !== null) {
    if (match.index > lastIndex) {
      result += formatPlainSegment(str.slice(lastIndex, match.index), nodes);
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      result += renderLatex(token.slice(2, -2), true);
    } else {
      result += renderLatex(token.slice(1, -1), false);
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < str.length) {
    result += formatPlainSegment(str.slice(lastIndex), nodes);
  }

  return result;
}

/**
 * Truncates text with `$LaTeX$` tokens WITHOUT ever slicing inside a formula!
 */
export function renderMathExcerpt(text = '', maxChars = 115) {
  if (!text) return '';
  const str = String(text).replace(/\[\[([^\]]+?)\]\]/g, '$1').replace(/\s+/g, ' ').trim();
  if (str.length <= maxChars) {
    return renderMathText(str);
  }

  const regex = /(\$\$[\s\S]+?\$\$|\$(?:\\.|[^$\n])+?\$)/g;
  const parts = [];
  let lastIndex = 0;
  let m;
  while ((m = regex.exec(str)) !== null) {
    if (m.index > lastIndex) {
      parts.push({ type: 'text', value: str.slice(lastIndex, m.index) });
    }
    parts.push({ type: 'math', value: m[0] });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < str.length) {
    parts.push({ type: 'text', value: str.slice(lastIndex) });
  }

  let acc = '';
  let visibleLen = 0;
  let truncated = false;

  for (const part of parts) {
    if (part.type === 'math') {
      const est = Math.min(18, Math.max(4, part.value.replace(/\\[a-zA-Z]+/g, 'x').length - 2));
      if (visibleLen + est > maxChars && visibleLen > 24) {
        truncated = true;
        break;
      }
      acc += part.value;
      visibleLen += est;
    } else {
      const remain = maxChars - visibleLen;
      if (part.value.length <= remain) {
        acc += part.value;
        visibleLen += part.value.length;
      } else {
        acc += part.value.slice(0, Math.max(0, remain)).trimEnd();
        truncated = true;
        break;
      }
    }
  }

  return renderMathText(acc) + (truncated ? '…' : '');
}

/**
 * Extracts all [[WikiLink]] backlinks pointing to targetNode across all nodes' notes & summaries.
 */
export function findBacklinks(targetNode, allNodes) {
  if (!targetNode) return [];
  const results = [];
  const regex = /\[\[([^\]]+?)\]\]/g;
  for (const n of allNodes) {
    if (n.id === targetNode.id) continue;
    const corpus = `${n.summary || ''}\n${n.notes || ''}`;
    let m;
    let hit = false;
    while ((m = regex.exec(corpus)) !== null) {
      const resolved = resolveWikiTarget(m[1], allNodes);
      if (resolved && resolved.id === targetNode.id) {
        hit = true;
        break;
      }
    }
    if (hit) results.push(n);
  }
  return results;
}
