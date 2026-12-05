/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Import / Export, Citations & Snapshots
   Supports: JSON, BibTeX (.bib) Import & Export, Thread-Grouped Markdown Review,
             Comparison Matrix Export, Vector SVG, High-DPI PNG,
             Standard Citations (GB/T 7714, APA, BibTeX) & DOI/arXiv Autofill
   ========================================================================== */

import { NODE_TYPES, READING_STATES, RELATION_TYPES } from '../constants.js';
import { uid } from '../store.js';
import { computeThreads } from './graph-analysis.js';

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Export complete knowledge atlas as JSON backup */
export function exportJsonBackup(state) {
  const payload = {
    app: 'Jingwei-Tianshu',
    version: 3,
    exportedAt: new Date().toISOString(),
    datasetName: state.datasetName,
    nodes: state.nodes,
    edges: state.edges,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `jingwei-tianshu-${new Date().toISOString().slice(0, 10)}.json`);
}

/** Generate standard citation string in GB/T 7714, APA, or BibTeX */
export function formatCitation(node, style = 'gbt7714') {
  const authors = node.authors || '佚名';
  const year = node.year || 'n.d.';
  const title = node.title || '未命名文献';
  const venue = node.venue || 'Working Paper / Preprint';
  const doiPart = node.doi ? (node.doi.startsWith('arXiv') ? node.doi : `DOI:${node.doi}`) : '';

  if (style === 'bibtex') {
    const firstAuthor = (node.authors || 'author')
      .split(',')[0]
      .trim()
      .split(/\s+/)
      .pop()
      .replace(/[^A-Za-z0-9]/g, '')
      .toLowerCase() || 'entry';
    const key = `${firstAuthor}${node.year || ''}_${(node.shortTitle || title)
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 10)
      .toLowerCase() || 'ref'}`;
    const bibAuthor = (node.authors || '').replace(/,\s*/g, ' and ');
    const lines = [
      `@article{${key},`,
      `  title = {${title}},`,
      bibAuthor ? `  author = {${bibAuthor}},` : null,
      node.year ? `  year = {${node.year}},` : null,
      node.venue ? `  journal = {${node.venue}},` : null,
      node.doi ? `  doi = {${node.doi}},` : null,
      node.url ? `  url = {${node.url}},` : null,
      `}`,
    ].filter(Boolean);
    return lines.join('\n');
  }

  if (style === 'apa') {
    return `${authors} (${year}). ${title}. ${venue}.${node.url ? ` ${node.url}` : ''}`;
  }

  // Default: GB/T 7714-2015 Academic Standard
  const mark = node.venue?.toLowerCase().includes('arxiv') ? '[EB/OL]' : '[J]';
  return `${authors}. ${title}${mark}. ${venue}, ${year}.${doiPart ? ` ${doiPart}.` : ''}`;
}

/** Export entire filtered paper library as a standard .bib file */
export function exportBibtexFile(nodes, datasetName = 'jingwei') {
  const entries = nodes.map((n) => formatCitation(n, 'bibtex')).join('\n\n');
  const blob = new Blob([entries], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, `${datasetName}-refs-${new Date().toISOString().slice(0, 10)}.bib`);
}

/** Export current filtered atlas as a Thread-Grouped Markdown Literature Review */
export function exportMarkdownReview(nodes, edges, title = '学术脉络综述') {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const threads = computeThreads(nodes, edges);

  const lines = [
    `# ${title}`,
    ``,
    `> 由 **经纬 · 天枢 (Jingwei 3.0)** 生成 · 共 ${nodes.length} 个条目、${edges.length} 条脉络关系 · ${new Date().toLocaleDateString('zh-CN')}`,
    ``,
  ];

  for (const th of threads) {
    lines.push(`## ${th.label}（${th.subtitle}）\n`);
    for (const n of th.items) {
      const typeLabel = NODE_TYPES[n.type]?.label || '文献';
      const statusLabel = READING_STATES[n.status]?.label || '未读';
      lines.push(`### ${n.keystone ? '★ ' : ''}${n.title}`);
      lines.push(
        `- **类型**：${typeLabel} ｜ **状态**：${statusLabel}${n.year ? ` ｜ **年份**：${n.year}` : ''}${n.venue ? ` ｜ **出处**：${n.venue}` : ''}`
      );
      if (n.authors) lines.push(`- **作者**：${n.authors}`);
      if (n.doi) lines.push(`- **标识**：\`${n.doi}\``);
      if (n.tags?.length) lines.push(`- **标签**：${n.tags.map((t) => `\`#${t}\``).join(' ')}`);
      if (n.summary) lines.push(`\n**核心洞察**\n\n${n.summary}`);
      if (n.equations?.length) {
        lines.push(`\n**核心公式**`);
        for (const eq of n.equations) {
          lines.push(`- ${eq.label || '公式'}：\n$$\n${eq.latex}\n$$`);
        }
      }
      if (n.notes) lines.push(`\n**研究笔记**\n\n${n.notes}`);

      const outEdges = edges.filter((e) => e.source === n.id);
      if (outEdges.length) {
        lines.push(`\n**脉络关联**`);
        for (const e of outEdges) {
          const tgt = nodeMap.get(e.target);
          if (!tgt) continue;
          const rLabel = RELATION_TYPES[e.type]?.label || '相关';
          lines.push(`- **${rLabel}** → *${tgt.title}*${e.note ? `（${e.note}）` : ''}`);
        }
      }
      lines.push(`\n---\n`);
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  downloadBlob(blob, `jingwei-review-${new Date().toISOString().slice(0, 10)}.md`);
}

/** Export Comparison Matrix as Markdown Table */
export function exportComparisonMarkdown(selectedNodes, edges) {
  if (!selectedNodes.length) return;
  const nodeMap = new Map(selectedNodes.map((n) => [n.id, n]));
  const cleanCell = (s = '') => String(s).replace(/\|/g, '\\|').replace(/\n+/g, ' ');
  const headers = ['对比维度', ...selectedNodes.map((n) => cleanCell(n.shortTitle || n.title))];
  const sep = headers.map(() => '---');

  const rows = [
    ['年份与出处', ...selectedNodes.map((n) => cleanCell(`${n.year || '—'} · ${n.venue || '—'}`))],
    ['作者', ...selectedNodes.map((n) => cleanCell(n.authors || '—'))],
    ['核心洞察', ...selectedNodes.map((n) => cleanCell(n.summary || '—'))],
    [
      '代表性公式',
      ...selectedNodes.map((n) =>
        cleanCell(n.equations?.[0] ? `$${n.equations[0].latex}$` : '—')
      ),
    ],
    [
      '脉络关系',
      ...selectedNodes.map((n) => {
        const rels = edges
          .filter((e) => e.source === n.id)
          .map((e) => `${RELATION_TYPES[e.type]?.label || '关联'}→${nodeMap.get(e.target)?.shortTitle || e.target}`);
        return cleanCell(rels.join('；') || '—');
      }),
    ],
    ['批判性笔记', ...selectedNodes.map((n) => cleanCell(n.notes || '—'))],
  ];

  const md = [
    `# 多文献横向对比矩阵`,
    ``,
    `| ${headers.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  downloadBlob(blob, `jingwei-matrix-${new Date().toISOString().slice(0, 10)}.md`);
}

/** Export current SVG canvas OR 3D Celestial Canvas snapshot */
export function exportGraphSnapshot(format = 'svg') {
  const celestialCanvas = document.querySelector('#graph-stage canvas.celestial-canvas');
  if (celestialCanvas && !celestialCanvas.closest('.hidden')) {
    celestialCanvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `jingwei-celestial-3d-${new Date().toISOString().slice(0, 10)}.png`);
    }, 'image/png');
    return 'png-3d';
  }

  const svg = document.querySelector('#graph-stage svg.graph-svg');
  if (!svg) return false;
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const bg =
    getComputedStyle(document.documentElement).getPropertyValue('--bg-canvas').trim() || '#faf7f2';
  const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  rect.setAttribute('width', '100%');
  rect.setAttribute('height', '100%');
  rect.setAttribute('fill', bg);
  clone.insertBefore(rect, clone.firstChild);

  const serializer = new XMLSerializer();
  const str = serializer.serializeToString(clone);
  const blob = new Blob([str], { type: 'image/svg+xml;charset=utf-8' });

  if (format === 'svg') {
    downloadBlob(blob, `jingwei-atlas-${new Date().toISOString().slice(0, 10)}.svg`);
    return 'svg';
  }
  return false;
}

/** Lightweight BibTeX (.bib) parser */
export function parseBibtex(rawText) {
  const entries = [];
  const entryRegex = /@\w+\s*\{\s*[^,]+,([\s\S]*?)\n\}/g;
  let match;

  while ((match = entryRegex.exec(rawText)) !== null) {
    const body = match[1];
    const fields = {};
    const fieldRegex = /(\w+)\s*=\s*(?:\{([\s\S]*?)\}|"([\s\S]*?)"|(\d+))\s*,?/g;
    let fm;
    while ((fm = fieldRegex.exec(body)) !== null) {
      const key = fm[1].toLowerCase();
      const val = (fm[2] ?? fm[3] ?? fm[4] ?? '')
        .replace(/\s+/g, ' ')
        .replace(/[{}]/g, '')
        .trim();
      fields[key] = val;
    }
    if (!fields.title) continue;
    entries.push({
      id: uid('bib'),
      type: 'paper',
      title: fields.title,
      shortTitle: fields.title.slice(0, 26),
      authors: (fields.author || '').replace(/\s+and\s+/gi, ', '),
      year: Number(fields.year) || new Date().getFullYear(),
      venue: fields.journal || fields.booktitle || fields.publisher || '',
      doi: fields.doi || (fields.eprint ? `arXiv:${fields.eprint}` : ''),
      url: fields.url || (fields.doi ? `https://doi.org/${fields.doi}` : ''),
      status: 'unread',
      keystone: false,
      tags: fields.keywords
        ? fields.keywords
            .split(/[,;]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : ['BibTeX导入'],
      summary: fields.abstract || '',
      equations: [],
      notes: '',
      images: [],
    });
  }
  return entries;
}

/** Crossref (DOI) & arXiv live metadata fetcher */
export async function fetchIdentifierMetadata(rawInput) {
  const input = (rawInput || '').trim();
  if (!input) throw new Error('请先输入 DOI 或 arXiv 编号');

  const arxivMatch = input.match(/(?:arxiv:\s*)?(\d{4}\.\d{4,5}(?:v\d+)?)/i);
  if (arxivMatch && !input.includes('10.')) {
    const id = arxivMatch[1];
    const resp = await fetch(
      `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(id)}`
    );
    if (!resp.ok) throw new Error('arXiv 查询失败');
    const xmlText = await resp.text();
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const entry = doc.querySelector('entry');
    if (!entry) throw new Error('未找到该 arXiv 论文');
    const title = (entry.querySelector('title')?.textContent || '').replace(/\s+/g, ' ').trim();
    const summary = (entry.querySelector('summary')?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    const published = entry.querySelector('published')?.textContent || '';
    const year = published ? Number(published.slice(0, 4)) : new Date().getFullYear();
    const authors = Array.from(entry.querySelectorAll('author > name'))
      .map((el) => el.textContent.trim())
      .join(', ');
    return {
      title,
      authors,
      year,
      venue: `arXiv:${id}`,
      doi: `arXiv:${id}`,
      url: `https://arxiv.org/abs/${id}`,
      summary,
    };
  }

  const doiClean = input
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '');
  const resp = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doiClean)}`);
  if (!resp.ok) throw new Error('未检索到该 DOI 文献');
  const json = await resp.json();
  const msg = json.message || {};
  const title = Array.isArray(msg.title) ? msg.title[0] : msg.title || '';
  const authors = (msg.author || [])
    .map((a) => [a.given, a.family].filter(Boolean).join(' '))
    .join(', ');
  const year =
    msg.published?.['date-parts']?.[0]?.[0] ||
    msg.issued?.['date-parts']?.[0]?.[0] ||
    new Date().getFullYear();
  const venue = Array.isArray(msg['container-title']) ? msg['container-title'][0] : '';
  return {
    title,
    authors,
    year,
    venue,
    doi: doiClean,
    url: msg.URL || `https://doi.org/${doiClean}`,
    summary: '',
  };
}
