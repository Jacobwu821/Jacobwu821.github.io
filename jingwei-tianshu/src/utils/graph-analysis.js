/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Graph Topology, PageRank Pillars,
   Structural Hole Frontier Radar & Time-Lapse Documentary Narrator
   ========================================================================== */

import { NODE_TYPES, RELATION_TYPES } from '../constants.js';

/**
 * Connected component lineage clustering ("脉络 A", "脉络 B", ..., "独立条目")
 */
export function computeThreads(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map(nodes.map((n) => [n.id, new Set()]));

  for (const e of edges) {
    if (nodeMap.has(e.source) && nodeMap.has(e.target)) {
      adj.get(e.source).add(e.target);
      adj.get(e.target).add(e.source);
    }
  }

  const visited = new Set();
  const components = [];

  for (const node of nodes) {
    if (visited.has(node.id)) continue;
    const comp = [];
    const queue = [node.id];
    visited.add(node.id);
    while (queue.length) {
      const curr = queue.shift();
      comp.push(nodeMap.get(curr));
      for (const nxt of adj.get(curr) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    comp.sort((a, b) => (a.year || 9999) - (b.year || 9999));
    components.push(comp);
  }

  const multi = components
    .filter((c) => c.length > 1)
    .sort((a, b) => b.length - a.length || (a[0].year || 0) - (b[0].year || 0));

  const singles = components.filter((c) => c.length === 1).map((c) => c[0]);

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const groups = multi.map((items, idx) => {
    const years = items.map((i) => i.year).filter(Boolean);
    const minY = years.length ? Math.min(...years) : null;
    const maxY = years.length ? Math.max(...years) : null;
    const lead = items.find((i) => i.keystone) || items[0];
    const leadHint =
      lead?.shortTitle ||
      (lead?.authors ? lead.authors.split(',')[0].trim() : lead?.title?.slice(0, 12));
    return {
      id: `thread-${idx}`,
      index: idx,
      label: `脉络 ${letters[idx] || idx + 1}`,
      subtitle: minY
        ? minY === maxY
          ? `${minY} · ${leadHint}`
          : `${minY}–${maxY} · ${leadHint}起`
        : `${items.length} 个关联节点`,
      items,
      isThread: true,
    };
  });

  if (singles.length > 0) {
    groups.push({
      id: 'thread-isolated',
      index: multi.length,
      label: '独立条目',
      subtitle: '尚未接入脉络连线',
      items: singles,
      isThread: false,
    });
  }

  return groups;
}

/**
 * Upstream ancestry (溯源) & downstream evolution (演进) BFS path tracing.
 */
export function traceLineage(focusId, nodes, edges) {
  const ancestors = new Set();
  const descendants = new Set();
  const activeEdgeIds = new Set();

  if (!focusId) {
    return { focusId: null, ancestors, descendants, activeNodeIds: new Set(), activeEdgeIds };
  }

  const outgoing = new Map();
  const incoming = new Map();

  for (const e of edges) {
    if (!outgoing.has(e.source)) outgoing.set(e.source, []);
    outgoing.get(e.source).push(e);
    if (!incoming.has(e.target)) incoming.set(e.target, []);
    incoming.get(e.target).push(e);
  }

  const upQueue = [focusId];
  const upSeen = new Set([focusId]);
  while (upQueue.length) {
    const cur = upQueue.shift();
    for (const e of outgoing.get(cur) || []) {
      activeEdgeIds.add(e.id);
      if (!upSeen.has(e.target)) {
        upSeen.add(e.target);
        ancestors.add(e.target);
        upQueue.push(e.target);
      }
    }
  }

  const downQueue = [focusId];
  const downSeen = new Set([focusId]);
  while (downQueue.length) {
    const cur = downQueue.shift();
    for (const e of incoming.get(cur) || []) {
      activeEdgeIds.add(e.id);
      if (!downSeen.has(e.source)) {
        downSeen.add(e.source);
        descendants.add(e.source);
        downQueue.push(e.source);
      }
    }
  }

  const activeNodeIds = new Set([focusId, ...ancestors, ...descendants]);
  return { focusId, ancestors, descendants, activeNodeIds, activeEdgeIds };
}

export function computeDegrees(nodes, edges) {
  const deg = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of edges) {
    if (deg.has(e.source)) deg.set(e.source, deg.get(e.source) + 1);
    if (deg.has(e.target)) deg.set(e.target, deg.get(e.target) + 1);
  }
  return deg;
}

/**
 * Computes Scholarly Foundational PageRank (0–100) + Shortest-Path Bridge Score.
 * Since `source -> target` means `source` builds on / cites `target`,
 * PageRank flows along `source -> target` so foundational roots & heavily-built-upon milestones score highest!
 */
export function computeScholarlyMetrics(nodes, edges) {
  const N = nodes.length;
  const metrics = new Map();
  if (N === 0) return metrics;

  const ids = nodes.map((n) => n.id);
  const idxMap = new Map(ids.map((id, i) => [id, i]));
  const outLinks = Array.from({ length: N }, () => []);
  const inDegree = new Array(N).fill(0);
  const outDegree = new Array(N).fill(0);
  const undirected = Array.from({ length: N }, () => []);

  for (const e of edges) {
    const u = idxMap.get(e.source);
    const v = idxMap.get(e.target);
    if (u === undefined || v === undefined) continue;
    outLinks[u].push(v);
    outDegree[u]++;
    inDegree[v]++;
    undirected[u].push(v);
    undirected[v].push(u);
  }

  // Iterative PageRank (28 iterations, damping = 0.85)
  let pr = new Array(N).fill(1 / N);
  const d = 0.85;
  for (let iter = 0; iter < 28; iter++) {
    const next = new Array(N).fill((1 - d) / N);
    let sinkSum = 0;
    for (let u = 0; u < N; u++) {
      if (outLinks[u].length === 0) {
        sinkSum += pr[u];
      } else {
        const share = (d * pr[u]) / outLinks[u].length;
        for (const v of outLinks[u]) next[v] += share;
      }
    }
    const sinkShare = (d * sinkSum) / N;
    for (let i = 0; i < N; i++) next[i] += sinkShare;
    pr = next;
  }

  // Brandes unweighted shortest-path betweenness centrality for Bridge Score
  const between = new Array(N).fill(0);
  for (let s = 0; s < N; s++) {
    const stack = [];
    const pred = Array.from({ length: N }, () => []);
    const sigma = new Array(N).fill(0);
    sigma[s] = 1;
    const dist = new Array(N).fill(-1);
    dist[s] = 0;
    const queue = [s];
    while (queue.length) {
      const v = queue.shift();
      stack.push(v);
      for (const w of undirected[v]) {
        if (dist[w] < 0) {
          queue.push(w);
          dist[w] = dist[v] + 1;
        }
        if (dist[w] === dist[v] + 1) {
          sigma[w] += sigma[v];
          pred[w].push(v);
        }
      }
    }
    const delta = new Array(N).fill(0);
    while (stack.length) {
      const w = stack.pop();
      for (const v of pred[w]) {
        delta[v] += (sigma[v] / Math.max(1, sigma[w])) * (1 + delta[w]);
      }
      if (w !== s) between[w] += delta[w];
    }
  }

  const maxPr = Math.max(...pr, 1e-6);
  const maxBw = Math.max(...between, 1e-6);

  nodes.forEach((n, i) => {
    const impactScore = Math.round(
      Math.min(99, 22 + (pr[i] / maxPr) * 66 + (n.keystone ? 11 : 0))
    );
    const bridgeScore = Math.round((between[i] / maxBw) * 100);
    metrics.set(n.id, {
      impactScore,
      bridgeScore,
      citedByCount: inDegree[i],
      referencesCount: outDegree[i],
      totalDegree: inDegree[i] + outDegree[i],
    });
  });

  return metrics;
}

/**
 * Structural Hole & Frontier Research Gap Detector:
 * Finds high-potential unlinked pairs across threads or distant neighborhoods,
 * open questions needing answers, and dialectical contradiction/improvement pairs.
 */
export function detectResearchGaps(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const directPairs = new Set();
  const neighbors = new Map(nodes.map((n) => [n.id, new Set()]));

  for (const e of edges) {
    directPairs.add(`${e.source}|${e.target}`);
    directPairs.add(`${e.target}|${e.source}`);
    neighbors.get(e.source)?.add(e.target);
    neighbors.get(e.target)?.add(e.source);
  }

  const threads = computeThreads(nodes, edges);
  const threadOf = new Map();
  for (const th of threads) {
    for (const item of th.items) threadOf.set(item.id, th.id);
  }

  // 1. Structural Hole Bridge Candidates
  const bridgeHypotheses = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (directPairs.has(`${a.id}|${b.id}`)) continue;

      const tagsA = new Set((a.tags || []).map((t) => t.toLowerCase()));
      const sharedTags = (b.tags || []).filter((t) => tagsA.has(t.toLowerCase()));

      // Shared 2-hop neighbors
      const nbA = neighbors.get(a.id) || new Set();
      const nbB = neighbors.get(b.id) || new Set();
      const sharedNeighbors = [...nbA].filter((x) => nbB.has(x));

      const crossThread = threadOf.get(a.id) !== threadOf.get(b.id);
      const hasQuestion = a.type === 'question' || b.type === 'question';
      const methodToPaper =
        (a.type === 'method' && b.type === 'paper') ||
        (b.type === 'method' && a.type === 'paper');

      let score = 0;
      score += sharedTags.length * 28;
      score += sharedNeighbors.length * 22;
      if (crossThread && (sharedTags.length > 0 || hasQuestion)) score += 26;
      if (hasQuestion && sharedTags.length > 0) score += 18;
      if (methodToPaper && sharedTags.length > 0) score += 14;

      if (score >= 28) {
        const newer = (a.year || 0) >= (b.year || 0) ? a : b;
        const older = newer === a ? b : a;
        let suggestedRel = 'related';
        if (older.type === 'question') suggestedRel = 'answers_question';
        else if (newer.type === 'question') suggestedRel = 'explores_concept';
        else if (older.type === 'method') suggestedRel = 'uses_method';
        else if (older.type === 'concept') suggestedRel = 'explores_concept';
        else suggestedRel = 'builds_on';

        const reasons = [];
        if (crossThread) reasons.push('跨越独立研究脉络的结构洞');
        if (sharedTags.length) reasons.push(`共享领域特征 #${sharedTags.join(' #')}`);
        if (sharedNeighbors.length) {
          const mid = nodeMap.get(sharedNeighbors[0]);
          reasons.push(`共同关联「${mid?.shortTitle || mid?.title?.slice(0, 12)}」但尚未直接对话`);
        }

        bridgeHypotheses.push({
          source: newer,
          target: older,
          suggestedRel,
          score: Math.min(98, score),
          reason: reasons.join(' · '),
        });
      }
    }
  }
  bridgeHypotheses.sort((a, b) => b.score - a.score);

  // 2. Open Questions & Frontier Bottlenecks
  const openQuestions = nodes
    .filter((n) => n.type === 'question')
    .map((q) => {
      const answers = edges.filter(
        (e) => e.target === q.id && (e.type === 'answers_question' || e.type === 'improves')
      );
      return {
        node: q,
        answerCount: answers.length,
        solverNodes: answers.map((e) => nodeMap.get(e.source)).filter(Boolean),
      };
    })
    .sort((a, b) => a.answerCount - b.answerCount);

  // 3. Dialectical Tensions (Contradicts & Paradigm Shifts)
  const dialectics = edges
    .filter((e) => e.type === 'contradicts' || e.type === 'improves')
    .map((e) => ({
      edge: e,
      challenger: nodeMap.get(e.source),
      thesis: nodeMap.get(e.target),
      relLabel: RELATION_TYPES[e.type]?.label || e.type,
    }))
    .filter((d) => d.challenger && d.thesis)
    .sort((a, b) => (a.edge.type === 'contradicts' ? -1 : 1));

  return {
    bridgeHypotheses: bridgeHypotheses.slice(0, 6),
    openQuestions,
    dialectics: dialectics.slice(0, 6),
  };
}

/**
 * Generates Documentary Era Story Cards for the Time-Lapse Evolution Cinema!
 */
export function buildEpochNarratives(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const byYear = new Map();
  for (const n of nodes) {
    const yr = Number.isFinite(n.year) ? n.year : new Date().getFullYear();
    if (!byYear.has(yr)) byYear.set(yr, []);
    byYear.get(yr).push(n);
  }

  const years = [...byYear.keys()].sort((a, b) => a - b);
  return years.map((year) => {
    const born = byYear.get(year);
    const keystones = born.filter((n) => n.keystone);
    const lead = keystones[0] || born[0];
    const yearEdges = edges.filter((e) => {
      const src = nodeMap.get(e.source);
      return src && src.year === year;
    });

    const headlines = born.map((n) => n.shortTitle || n.title.slice(0, 18));
    const headline =
      keystones.length > 0
        ? `★ 里程碑涌现：${headlines.slice(0, 3).join(' · ')}`
        : `${headlines.slice(0, 3).join(' · ')}`;

    const relSnippets = yearEdges.slice(0, 2).map((e) => {
      const s = nodeMap.get(e.source);
      const t = nodeMap.get(e.target);
      const r = RELATION_TYPES[e.type]?.label || '关联';
      return `${s?.shortTitle || s?.title?.slice(0, 12)} ${r}「${t?.shortTitle || t?.title?.slice(0, 12)}」`;
    });

    const summarySnippet = lead?.summary
      ? lead.summary.replace(/\$[^$]+\$/g, '').slice(0, 74) + (lead.summary.length > 74 ? '…' : '')
      : '';

    const body = [
      `本年新增 ${born.length} 项（${born.map((b) => NODE_TYPES[b.type]?.label || '文献').join('/')}）。`,
      relSnippets.length ? relSnippets.join('；') + '。' : '',
      summarySnippet,
    ]
      .filter(Boolean)
      .join(' ');

    return {
      year,
      bornIds: new Set(born.map((n) => n.id)),
      headline,
      body,
    };
  });
}
