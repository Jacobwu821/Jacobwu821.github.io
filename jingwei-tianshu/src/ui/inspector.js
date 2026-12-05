/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Docked Right Editorial Detail Inspector
   Includes: PageRank Badge, Lineage Trace, [[WikiLink]] Jumps, Backlinks,
             One-Click Standard Citations (GB/T 7714 / BibTeX / APA) & Lightbox
   ========================================================================== */

import { NODE_TYPES, READING_STATE_LIST, RELATION_TYPES } from '../constants.js';
import { store } from '../store.js';
import { computeScholarlyMetrics } from '../utils/graph-analysis.js';
import { icon } from '../utils/icons.js';
import { formatCitation } from '../utils/io.js';
import { escapeHtml, findBacklinks, renderLatex, renderMathText } from '../utils/math.js';

export function renderInspector(container, actions) {
  const nodeId = store.state.selectedNodeId;
  const node = nodeId ? store.getNode(nodeId) : null;

  if (!node) {
    container.classList.add('closed');
    return;
  }

  container.classList.remove('closed');
  const allNodes = store.state.nodes;
  const t = NODE_TYPES[node.type] || NODE_TYPES.paper;
  const isTraced = store.state.traceNodeId === node.id;
  const inCompare = store.state.selectedIds.has(node.id);

  const metrics = computeScholarlyMetrics(allNodes, store.state.edges).get(node.id) || {
    impactScore: 0,
    citedByCount: 0,
  };
  const backlinks = findBacklinks(node, allNodes);

  const outgoing = store.state.edges.filter((e) => e.source === node.id);
  const incoming = store.state.edges.filter((e) => e.target === node.id);

  container.innerHTML = `
    <div class="inspector-head">
      <div class="inspector-top-row">
        <div class="inspector-badges">
          <span class="type-badge" style="--node-color:var(${t.colorVar});--node-soft:var(${t.softVar});">
            <span class="shape-dot shape-${t.id}" style="width:8px;height:8px;"></span>
            ${t.label}
          </span>
          <span class="impact-badge" title="PageRank 学术基石指数">基石 P${metrics.impactScore}</span>
          <button class="keystone-btn ${node.keystone ? 'active' : ''}" id="insp-keystone-btn" title="标记为关键里程碑">
            ${node.keystone ? icon('starFilled') : icon('star')}
            ${node.keystone ? '里程碑' : '标为关键'}
          </button>
        </div>
        <button class="icon-btn" id="insp-close-btn" title="关闭详情 (Esc)">
          ${icon('close')}
        </button>
      </div>

      <h2 class="inspector-title">${renderMathText(node.title)}</h2>

      <div class="inspector-meta-line">
        ${node.authors ? `<span>${escapeHtml(node.authors)}</span>` : ''}
        ${node.year ? `<span class="inspector-meta-mono">${node.year}</span>` : ''}
        ${node.venue ? `<span>${escapeHtml(node.venue)}</span>` : ''}
        ${node.doi ? `<span class="inspector-meta-mono">${escapeHtml(node.doi)}</span>` : ''}
      </div>

      <div class="inspector-quick-bar">
        <div class="segmented" aria-label="阅读状态">
          ${READING_STATE_LIST.map(
            (st) => `
            <button class="segmented-btn ${node.status === st.id ? 'active' : ''}" data-set-status="${st.id}" style="padding:4px 9px;font-size:11.5px;">
              ${st.label}
            </button>`
          ).join('')}
        </div>

        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm" id="insp-studio-btn" title="在双链精读舱中打开">
            ${icon('book')} 精读
          </button>
          <button class="btn btn-sm ${isTraced ? 'btn-primary' : ''}" id="insp-trace-btn" title="在图谱上点亮此条目的前序溯源与后续演进路径">
            ${icon('trace')} ${isTraced ? '退出溯源' : '溯源'}
          </button>
        </div>
      </div>
    </div>

    <div class="inspector-body">
      ${
        node.summary
          ? `<div class="inspector-callout">
              <div class="inspector-section-title" style="color:var(--accent);">核心洞察</div>
              <div class="inspector-prose">${renderMathText(node.summary, allNodes)}</div>
            </div>`
          : ''
      }

      ${
        node.equations?.length
          ? `<div>
              <div class="inspector-section-title">核心公式 (${node.equations.length})</div>
              <div class="equation-list">
                ${node.equations
                  .map(
                    (eq, idx) => `
                  <div class="equation-card">
                    <div class="equation-card-head">
                      <span class="equation-card-label">${escapeHtml(eq.label || `公式 ${idx + 1}`)}</span>
                      <button class="equation-copy-btn" data-copy-latex="${idx}">复制 LaTeX</button>
                    </div>
                    <div class="equation-render">${renderLatex(eq.latex, true)}</div>
                  </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      ${
        node.notes
          ? `<div>
              <div class="inspector-section-title">研究笔记与双链思考</div>
              <div class="inspector-prose">${renderMathText(node.notes, allNodes)}</div>
            </div>`
          : ''
      }

      ${
        backlinks.length > 0
          ? `<div>
              <div class="inspector-section-title">双向反向链接 (${backlinks.length})</div>
              <div class="rel-cards">
                ${backlinks
                  .map(
                    (bn) => `
                  <div class="rel-card" data-jump-node="${bn.id}">
                    <div class="rel-card-main">
                      <div class="rel-card-tag" style="color:var(--accent);">⟡ 被双链提及</div>
                      <div class="rel-card-title">${escapeHtml(bn.title)}</div>
                    </div>
                  </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      ${
        node.tags?.length
          ? `<div>
              <div class="inspector-section-title">主题标签</div>
              <div class="tag-cloud">
                ${node.tags
                  .map(
                    (tg) => `<button class="tag-pill" data-jump-tag="${escapeHtml(tg)}">#${escapeHtml(tg)}</button>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <!-- Upstream & Downstream Lineage Relations -->
      <div>
        <div class="inspector-section-title">
          <span>脉络关联 (上游 ${outgoing.length} · 下游 ${incoming.length})</span>
          <button class="sidebar-reset-link" id="insp-quick-link-btn">+ 添加关联</button>
        </div>
        ${
          outgoing.length + incoming.length === 0
            ? `<div style="font-size:12.5px;color:var(--text-muted);padding:10px 12px;border-radius:var(--radius-sm);background:var(--bg-surface-muted);">
                尚未建立脉络关系。可点击右上角“添加关联”或在画布上按住 Shift 拖拽连线。
              </div>`
            : `<div class="rel-cards">
                ${outgoing.map((e) => _renderRelCard(e, 'out')).join('')}
                ${incoming.map((e) => _renderRelCard(e, 'in')).join('')}
              </div>`
        }
      </div>

      <!-- Standard Academic Citation One-Click Copy -->
      <div>
        <div class="inspector-section-title">标准学术引文一键复制</div>
        <div class="cite-bar">
          <button class="btn btn-xs" data-copy-cite="gbt7714">${icon('quote')} GB/T 7714</button>
          <button class="btn btn-xs" data-copy-cite="bibtex">${icon('quote')} BibTeX</button>
          <button class="btn btn-xs" data-copy-cite="apa">${icon('quote')} APA 格式</button>
        </div>
      </div>

      <!-- High-Contrast Visual Figures & Attachments -->
      <div>
        <div class="inspector-section-title">论文图示与附件 (${(node.images || []).length})</div>
        ${
          node.images?.length
            ? `<div class="figure-grid" style="margin-bottom:9px;">
                ${node.images
                  .map(
                    (img, idx) => `
                  <div class="figure-thumb" data-open-img="${idx}">
                    <img src="${img.dataUrl}" alt="${escapeHtml(img.name || '图示')}" />
                    <button class="figure-remove" data-remove-img="${idx}" title="移除图片">${icon('close')}</button>
                  </div>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        <label class="figure-upload-btn" style="cursor:pointer;">
          ${icon('image')} 添加架构图 / 实验截图
          <input type="file" id="insp-img-input" accept="image/*" multiple style="display:none;" />
        </label>
      </div>
    </div>

    <div class="inspector-footer">
      <div style="display:flex;gap:7px;">
        <button class="btn btn-sm" id="insp-edit-btn">${icon('edit')} 编辑</button>
        <button class="btn btn-sm ${inCompare ? 'btn-soft' : ''}" id="insp-compare-btn" title="加入或移出多文献对比矩阵">
          ${inCompare ? '✓ 对比中' : '+ 对比'}
        </button>
        ${
          node.url
            ? `<a class="btn btn-sm" href="${escapeHtml(node.url)}" target="_blank" rel="noopener noreferrer">${icon('external')} 原文</a>`
            : ''
        }
      </div>
      <button class="btn btn-sm btn-danger" id="insp-delete-btn">${icon('trash')} 删除</button>
    </div>
  `;

  // Wire events
  container.querySelector('#insp-close-btn')?.addEventListener('click', () => {
    store.selectNode(null);
  });

  container.querySelector('#insp-keystone-btn')?.addEventListener('click', () => {
    const next = !node.keystone;
    store.patchNode(node.id, { keystone: next });
    actions.toast(next ? '已标记为关键里程碑 ★' : '已取消里程碑标记');
  });

  container.querySelectorAll('[data-set-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.patchNode(node.id, { status: btn.dataset.setStatus });
    });
  });

  container.querySelector('#insp-studio-btn')?.addEventListener('click', () => {
    store.openInStudio(node.id);
  });

  container.querySelector('#insp-trace-btn')?.addEventListener('click', () => {
    store.setTraceNode(node.id);
    if (store.state.traceNodeId) {
      actions.toast('已点亮前序溯源与后续演进光脉冲路径');
    }
  });

  container.querySelector('#insp-compare-btn')?.addEventListener('click', () => {
    store.toggleMultiSelect(node.id);
    actions.toast(
      store.state.selectedIds.has(node.id)
        ? '已加入横向对比池（按 2 可查看对比矩阵）'
        : '已从对比池移除'
    );
  });

  container.querySelectorAll('[data-copy-latex]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.copyLatex);
      const tex = node.equations?.[idx]?.latex || '';
      try {
        await navigator.clipboard.writeText(tex);
        btn.textContent = '已复制 ✓';
        setTimeout(() => (btn.textContent = '复制 LaTeX'), 1400);
      } catch {
        actions.toast('复制失败，请手动选择');
      }
    });
  });

  container.querySelectorAll('[data-copy-cite]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const style = btn.dataset.copyCite;
      const text = formatCitation(node, style);
      try {
        await navigator.clipboard.writeText(text);
        actions.toast(`已复制 ${style.toUpperCase()} 标准引文至剪贴板`);
      } catch {
        actions.toast(text);
      }
    });
  });

  container.querySelectorAll('[data-wiki-id]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const targetId = chip.dataset.wikiId;
      store.selectNode(targetId);
      actions.centerOnNode?.(targetId);
    });
  });

  container.querySelectorAll('[data-wiki-create]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const title = chip.dataset.wikiCreate;
      const created = store.saveNode({
        type: 'concept',
        title,
        shortTitle: title.slice(0, 18),
        year: node.year,
        status: 'unread',
        tags: ['双链衍生'],
      });
      store.addEdge(node.id, created.id, 'explores_concept', '由详情双链创建');
      actions.toast(`已创建并关联「${title}」`);
    });
  });

  container.querySelectorAll('[data-jump-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.toggleTagFilter(btn.dataset.jumpTag);
    });
  });

  container.querySelectorAll('[data-jump-node]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-del-edge]')) return;
      const targetId = card.dataset.jumpNode;
      store.selectNode(targetId);
      actions.centerOnNode?.(targetId);
    });
  });

  container.querySelectorAll('[data-del-edge]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      store.deleteEdge(btn.dataset.delEdge);
      actions.toast('已移除关系连线');
    });
  });

  container.querySelector('#insp-quick-link-btn')?.addEventListener('click', () => {
    actions.openEditor(node);
  });

  container.querySelector('#insp-img-input')?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    Promise.all(
      files.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve({ name: file.name, dataUrl: reader.result });
            reader.readAsDataURL(file);
          })
      )
    ).then((loaded) => {
      store.patchNode(node.id, { images: [...(node.images || []), ...loaded] });
      actions.toast(`已添加 ${loaded.length} 张图示`);
    });
  });

  container.querySelectorAll('[data-open-img]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-remove-img]')) return;
      const img = node.images?.[Number(el.dataset.openImg)];
      if (img) actions.openLightbox(img.dataUrl, img.name);
    });
  });

  container.querySelectorAll('[data-remove-img]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.removeImg);
      const next = (node.images || []).filter((_, i) => i !== idx);
      store.patchNode(node.id, { images: next });
    });
  });

  container.querySelector('#insp-edit-btn')?.addEventListener('click', () => {
    actions.openEditor(node);
  });

  container.querySelector('#insp-delete-btn')?.addEventListener('click', () => {
    if (confirm(`确定删除「${node.title}」及其关联连线吗？（支持 ⌘/Ctrl+Z 撤销）`)) {
      store.deleteNode(node.id);
      actions.toast('已删除条目（按 ⌘Z 可撤销）');
    }
  });
}

function _renderRelCard(edge, dir) {
  const otherId = dir === 'out' ? edge.target : edge.source;
  const other = store.getNode(otherId);
  if (!other) return '';
  const rel = RELATION_TYPES[edge.type] || RELATION_TYPES.related;
  const dirLabel = dir === 'out' ? `${rel.label} →` : `← 被「${rel.label}」`;

  return `
    <div class="rel-card" data-jump-node="${other.id}">
      <div class="rel-card-main">
        <div class="rel-card-tag" style="color:var(${rel.colorVar});">
          <span>${dirLabel}</span>
          ${edge.note ? `<span style="color:var(--text-muted);font-weight:400;">· ${escapeHtml(edge.note)}</span>` : ''}
        </div>
        <div class="rel-card-title">${escapeHtml(other.title)}</div>
      </div>
      <button class="icon-btn" style="width:26px;height:26px;" data-del-edge="${edge.id}" title="断开此关联">
        ${icon('close')}
      </button>
    </div>
  `;
}
