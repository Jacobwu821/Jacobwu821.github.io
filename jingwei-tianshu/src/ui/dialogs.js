/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Command Palette, Popovers & Modals
   ========================================================================== */

import {
  GRAPH_LAYOUTS,
  NODE_TYPES,
  RELATION_TYPE_LIST,
  RELATION_TYPES,
  SHORTCUTS,
  THEMES,
  WORKSPACES,
} from '../constants.js';
import { PRESET_DATASETS } from '../data/presets.js';
import { store } from '../store.js';
import { icon } from '../utils/icons.js';
import { escapeHtml } from '../utils/math.js';

export function showToast(toastRoot, message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 200ms ease';
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

export function closePopovers(popoverRoot) {
  popoverRoot.innerHTML = '';
}

/** Header "More" dropdown menu */
export function openMoreDropdown(popoverRoot, anchorEl, actions) {
  closePopovers(popoverRoot);
  const rect = anchorEl.getBoundingClientRect();
  const menu = document.createElement('div');
  menu.className = 'dropdown-menu';
  menu.style.top = `${rect.bottom + 8}px`;
  menu.style.right = `${Math.max(12, window.innerWidth - rect.right)}px`;

  menu.innerHTML = `
    <div class="dropdown-section-label">星图特技与视图</div>
    <button class="dropdown-item" data-act="3d"><span class="dropdown-item-left">${icon('globe')} 浑天星盘 3D 天球</span><span class="kbd">G</span></button>
    <button class="dropdown-item" data-act="timelapse"><span class="dropdown-item-left">${icon('play')} 演化时光机回放</span><span class="kbd">P</span></button>
    <button class="dropdown-item" data-act="flashcards"><span class="dropdown-item-left">${icon('cards')} 公式与洞见 3D 闪卡</span><span class="kbd">4</span></button>
    <div class="dropdown-divider"></div>
    <div class="dropdown-section-label">学术数据与导入导出</div>
    <button class="dropdown-item" data-act="preset"><span class="dropdown-item-left">${icon('book')} 切换预置学科星图</span></button>
    <button class="dropdown-item" data-act="import-bib"><span class="dropdown-item-left">${icon('upload')} 导入 BibTeX (.bib)</span></button>
    <button class="dropdown-item" data-act="import-json"><span class="dropdown-item-left">${icon('upload')} 导入 JSON 备份</span></button>
    <button class="dropdown-item" data-act="export-bib"><span class="dropdown-item-left">${icon('download')} 导出 BibTeX 文献库 (.bib)</span></button>
    <button class="dropdown-item" data-act="export-md"><span class="dropdown-item-left">${icon('fileText')} 导出脉络文献综述 (.md)</span></button>
    <button class="dropdown-item" data-act="export-snap"><span class="dropdown-item-left">${icon('image')} 导出高清星图 (SVG / PNG)</span></button>
    <button class="dropdown-item" data-act="export-json"><span class="dropdown-item-left">${icon('download')} 导出 JSON 完整备份</span></button>
    <div class="dropdown-divider"></div>
    <div class="dropdown-section-label">工作流</div>
    <button class="dropdown-item" data-act="undo"><span class="dropdown-item-left">${icon('undo')} 撤销</span><span class="kbd">⌘Z</span></button>
    <button class="dropdown-item" data-act="redo"><span class="dropdown-item-left">${icon('redo')} 重做</span><span class="kbd">⌘⇧Z</span></button>
    <button class="dropdown-item" data-act="cmd"><span class="dropdown-item-left">${icon('search')} 全局命令面板</span><span class="kbd">⌘K</span></button>
    <button class="dropdown-item" data-act="shortcuts"><span class="dropdown-item-left">${icon('keyboard')} 快捷键指南</span></button>
    <div class="dropdown-divider"></div>
    <button class="dropdown-item danger" data-act="clear"><span class="dropdown-item-left">${icon('trash')} 切换为空白画布</span></button>
  `;

  menu.querySelectorAll('[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closePopovers(popoverRoot);
      const act = btn.dataset.act;
      if (act === '3d') {
        store.setView('graph');
        store.setGraphLayout('celestial');
      }
      if (act === 'timelapse') store.startTimelapse();
      if (act === 'flashcards') {
        store.setStudioMode('flashcards');
        store.setView('studio');
      }
      if (act === 'preset') actions.openDatasetPicker();
      if (act === 'import-bib') actions.triggerBibImport();
      if (act === 'import-json') actions.triggerJsonImport();
      if (act === 'export-bib') actions.exportBibtex();
      if (act === 'export-json') actions.exportJson();
      if (act === 'export-md') actions.exportMarkdown();
      if (act === 'export-snap') actions.exportSnapshot();
      if (act === 'undo') actions.undo();
      if (act === 'redo') actions.redo();
      if (act === 'cmd') actions.openCommandPalette();
      if (act === 'shortcuts') actions.openShortcuts();
      if (act === 'clear') {
        if (confirm('确定清空当前画布为新空白知识库吗？（支持 ⌘Z 撤销）')) {
          store.loadPreset('blank');
          actions.toast('已切换为空白知识画布');
        }
      }
    });
  });

  popoverRoot.appendChild(menu);
}

/** Floating popover when dragging a relation wire between two nodes */
export function openLinkTypePopover(popoverRoot, sourceId, targetId, x, y, onToast) {
  closePopovers(popoverRoot);
  const src = store.getNode(sourceId);
  const tgt = store.getNode(targetId);
  if (!src || !tgt) return;

  const pop = document.createElement('div');
  pop.className = 'link-popover';
  const left = Math.min(window.innerWidth - 280, Math.max(12, x - 120));
  const top = Math.min(window.innerHeight - 260, Math.max(66, y + 10));
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;

  pop.innerHTML = `
    <div class="link-popover-title">
      建立关系：<strong>${escapeHtml(src.shortTitle || src.title.slice(0, 14))}</strong> → <strong>${escapeHtml(tgt.shortTitle || tgt.title.slice(0, 14))}</strong>
    </div>
    <input class="form-input" id="pop-rel-note" placeholder="关系说明（可选，例如：突破二次显存墙）" style="padding:6px 9px;font-size:12px;margin-bottom:9px;" />
    <div class="link-option-grid">
      ${RELATION_TYPE_LIST.map(
        (r) => `
        <button class="link-option-btn" data-rel-pick="${r.id}">
          <span style="width:9px;height:9px;border-radius:50%;background:var(${r.colorVar});flex-shrink:0;"></span>
          <span>${r.label}</span>
        </button>`
      ).join('')}
    </div>
  `;

  pop.querySelectorAll('[data-rel-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const relType = btn.dataset.relPick;
      const note = pop.querySelector('#pop-rel-note').value.trim();
      store.addEdge(sourceId, targetId, relType, note);
      closePopovers(popoverRoot);
      onToast(`已建立「${RELATION_TYPES[relType]?.label}」关系`);
    });
  });

  popoverRoot.appendChild(pop);
  setTimeout(() => pop.querySelector('#pop-rel-note')?.focus(), 20);
}

/** Edge click quick action popover */
export function openEdgePopover(popoverRoot, edge, x, y, onToast) {
  closePopovers(popoverRoot);
  const src = store.getNode(edge.source);
  const tgt = store.getNode(edge.target);
  const rel = RELATION_TYPES[edge.type] || RELATION_TYPES.related;

  const pop = document.createElement('div');
  pop.className = 'link-popover';
  pop.style.left = `${Math.min(window.innerWidth - 280, Math.max(12, x - 110))}px`;
  pop.style.top = `${Math.min(window.innerHeight - 170, Math.max(66, y + 10))}px`;

  pop.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
      <span style="font-size:12px;font-weight:700;color:var(${rel.colorVar});">${rel.label}</span>
      <button class="icon-btn" style="width:22px;height:22px;" id="edge-pop-close">${icon('close')}</button>
    </div>
    <div style="font-size:12px;color:var(--text-secondary);margin-bottom:6px;">
      ${escapeHtml(src?.shortTitle || src?.title || '')} → ${escapeHtml(tgt?.shortTitle || tgt?.title || '')}
    </div>
    ${edge.note ? `<div style="font-size:12px;color:var(--text-primary);padding:6px 8px;border-radius:6px;background:var(--bg-surface-muted);margin-bottom:8px;">${escapeHtml(edge.note)}</div>` : ''}
    <button class="btn btn-sm btn-danger" style="width:100%;" id="edge-pop-del">${icon('trash')} 删除此关系连线</button>
  `;

  pop.querySelector('#edge-pop-close').addEventListener('click', () => closePopovers(popoverRoot));
  pop.querySelector('#edge-pop-del').addEventListener('click', () => {
    store.deleteEdge(edge.id);
    closePopovers(popoverRoot);
    onToast('已删除关系连线');
  });

  popoverRoot.appendChild(pop);
}

/** Spotlight-style Command Palette (⌘K) */
export function openCommandPaletteModal(modalRoot, actions) {
  modalRoot.classList.add('active');
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="cmd-backdrop">
      <div class="cmd-card" role="dialog" aria-modal="true" aria-label="全局命令面板">
        <div class="cmd-input-wrap">
          <span style="color:var(--accent);display:inline-flex;">${icon('search')}</span>
          <input id="cmd-input" placeholder="搜索文献/概念，或输入 3D、时光机、对比、雷达、闪卡、敦煌…" autocomplete="off" />
          <span class="kbd">Esc</span>
        </div>
        <div class="cmd-results" id="cmd-results"></div>
      </div>
    </div>
  `;

  const input = modalRoot.querySelector('#cmd-input');
  const resultsEl = modalRoot.querySelector('#cmd-results');
  let activeIdx = 0;
  let currentItems = [];

  const close = () => {
    modalRoot.classList.remove('active');
    modalRoot.innerHTML = '';
  };

  modalRoot.querySelector('#cmd-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'cmd-backdrop') close();
  });

  const buildItems = (q) => {
    const query = q.trim().toLowerCase();
    const list = [];

    const cmds = [
      {
        title: '开启「浑天星盘 3D」立体天球视图',
        sub: '在可旋转 3D 天球与二十四宿赤道刻度环上俯瞰知识脉络',
        badge: '3D 星盘',
        run: () => {
          store.setView('graph');
          store.setGraphLayout('celestial');
        },
      },
      {
        title: '播放「演化时光机」学科演进纪实回放',
        sub: '按年代逐年点亮学术突破并播报里程碑解说字幕',
        badge: '时光机',
        run: () => store.startTimelapse(),
      },
      ...WORKSPACES.map((ws) => ({
        title: `切换工作台：${ws.fullLabel}`,
        sub: `快捷键 ${ws.key}`,
        badge: '工作台',
        run: () => store.setView(ws.id),
      })),
      {
        title: '打开多文献横向对比矩阵',
        sub: '并排对比核心公式、方法机制、基石指数与上下游脉络',
        badge: '矩阵',
        run: () => {
          store.setTableMode('compare');
          store.setView('table');
        },
      },
      {
        title: '进入 3D 公式与洞见速记闪卡',
        sub: '翻转自测全库核心 LaTeX 公式与学术洞见',
        badge: '闪卡',
        run: () => {
          store.setStudioMode('flashcards');
          store.setView('studio');
        },
      },
      {
        title: '新建知识星图条目',
        sub: '支持 DOI / arXiv 自动抓取与实时公式预览',
        badge: '新建',
        run: () => actions.openEditor(null),
      },
      ...GRAPH_LAYOUTS.map((l) => ({
        title: `切换图谱布局：${l.label}`,
        sub: '星图画布排版引擎',
        badge: '布局',
        run: () => {
          store.setView('graph');
          store.setGraphLayout(l.id);
        },
      })),
      ...THEMES.map((th) => ({
        title: `切换矿物主题：${th.name}`,
        sub: th.subtitle,
        badge: '主题',
        run: () => {
          store.setTheme(th.id);
          actions.toast(`已切换至「${th.name}」主题`);
        },
      })),
      {
        title: '切换预置学科星图知识库',
        sub: '大模型与推理 / 量子光学与微腔 / 蛋白质折叠与生命密码 / 空白画布',
        badge: '知识库',
        run: () => actions.openDatasetPicker(),
      },
      {
        title: '导出脉络文献综述 (.md)',
        sub: '按连通研究脉络自动组织成结构化 Markdown 文档',
        badge: '导出',
        run: () => actions.exportMarkdown(),
      },
    ];

    for (const n of store.state.nodes) {
      const hay = `${n.title} ${n.shortTitle} ${n.authors} ${(n.tags || []).join(' ')}`.toLowerCase();
      if (!query || hay.includes(query)) {
        const t = NODE_TYPES[n.type] || NODE_TYPES.paper;
        list.push({
          title: n.title,
          sub: `${t.label} · ${n.year || '—'} · ${n.authors || '未署作者'}`,
          badge: t.label,
          run: () => {
            store.selectNode(n.id);
            actions.centerOnNode?.(n.id);
          },
        });
      }
    }

    for (const c of cmds) {
      if (!query || `${c.title} ${c.sub} ${c.badge}`.toLowerCase().includes(query)) {
        list.push(c);
      }
    }

    return list.slice(0, 16);
  };

  const renderList = () => {
    currentItems = buildItems(input.value);
    activeIdx = Math.min(activeIdx, Math.max(0, currentItems.length - 1));
    if (!currentItems.length) {
      resultsEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">没有匹配的条目或命令</div>`;
      return;
    }
    resultsEl.innerHTML = currentItems
      .map(
        (item, idx) => `
      <button class="cmd-item ${idx === activeIdx ? 'active' : ''}" data-cmd-idx="${idx}">
        <div style="min-width:0;">
          <div class="cmd-item-title">${escapeHtml(item.title)}</div>
          <div class="cmd-item-sub">${escapeHtml(item.sub)}</div>
        </div>
        <span class="kbd">${escapeHtml(item.badge)}</span>
      </button>`
      )
      .join('');

    resultsEl.querySelectorAll('[data-cmd-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = currentItems[Number(btn.dataset.cmdIdx)];
        close();
        it?.run();
      });
    });
  };

  input.addEventListener('input', () => {
    activeIdx = 0;
    renderList();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = (activeIdx + 1) % Math.max(1, currentItems.length);
      renderList();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = (activeIdx - 1 + currentItems.length) % Math.max(1, currentItems.length);
      renderList();
    } else if (e.key === 'Enter' && currentItems[activeIdx]) {
      e.preventDefault();
      const it = currentItems[activeIdx];
      close();
      it.run();
    } else if (e.key === 'Escape') {
      close();
    }
  });

  renderList();
  setTimeout(() => input.focus(), 30);
}

/** Curated Preset Dataset Switcher Modal */
export function openDatasetPickerModal(modalRoot, onToast) {
  modalRoot.classList.add('active');
  const presets = Object.values(PRESET_DATASETS);

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="ds-backdrop">
      <div class="modal-card" style="max-width:740px;" role="dialog" aria-modal="true" aria-label="切换预置学科星图">
        <div class="modal-header">
          <h3>选择预置学科知识星图</h3>
          <button class="icon-btn" id="ds-close">${icon('close')}</button>
        </div>
        <div class="modal-body">
          <p style="margin:0;font-size:13px;color:var(--text-secondary);">
            内置三套精心考据的跨学科完整脉络（含双链笔记、真实公式、结构洞与时光机叙事）及空白画布，切换后仍可按 <span class="kbd">⌘Z</span> 随时撤回。
          </p>
          <div class="dataset-grid">
            ${presets
              .map(
                (p) => `
              <button class="dataset-card" data-load-preset="${p.id}" style="${store.state.datasetId === p.id ? 'border-color:var(--accent);background:var(--accent-soft);' : ''}">
                <div class="dataset-card-title">${escapeHtml(p.name)}</div>
                <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(p.subtitle)}</div>
                <div class="dataset-card-desc">${escapeHtml(p.description)}</div>
                <div class="dataset-card-meta">${p.nodes.length} 条目 · ${p.edges.length} 条脉络关系</div>
              </button>`
              )
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  const close = () => {
    modalRoot.classList.remove('active');
    modalRoot.innerHTML = '';
  };

  modalRoot.querySelector('#ds-close').addEventListener('click', close);
  modalRoot.querySelector('#ds-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'ds-backdrop') close();
  });

  modalRoot.querySelectorAll('[data-load-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.loadPreset;
      store.loadPreset(id);
      close();
      onToast(`已加载「${PRESET_DATASETS[id].name}」星图`);
    });
  });
}

/** Keyboard Shortcuts Modal */
export function openShortcutsModal(modalRoot) {
  modalRoot.classList.add('active');
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="sc-backdrop">
      <div class="modal-card" style="max-width:500px;" role="dialog" aria-modal="true" aria-label="快捷键指南">
        <div class="modal-header">
          <h3>全局快捷键指南</h3>
          <button class="icon-btn" id="sc-close">${icon('close')}</button>
        </div>
        <div class="modal-body" style="gap:9px;">
          ${SHORTCUTS.map(
            (s) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 2px;border-bottom:1px solid var(--border-subtle);">
              <span style="font-size:13px;color:var(--text-secondary);">${escapeHtml(s.desc)}</span>
              <span style="display:inline-flex;gap:5px;flex-shrink:0;">
                ${s.keys.map((k) => `<span class="kbd">${escapeHtml(k)}</span>`).join('')}
              </span>
            </div>`
          ).join('')}
        </div>
      </div>
    </div>
  `;

  const close = () => {
    modalRoot.classList.remove('active');
    modalRoot.innerHTML = '';
  };
  modalRoot.querySelector('#sc-close').addEventListener('click', close);
  modalRoot.querySelector('#sc-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'sc-backdrop') close();
  });
}

/** Image Lightbox */
export function openImageLightbox(modalRoot, dataUrl, caption = '') {
  modalRoot.classList.add('active');
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="lb-backdrop" style="flex-direction:column;gap:12px;">
      <img class="lightbox-img" src="${dataUrl}" alt="${escapeHtml(caption)}" />
      ${caption ? `<div style="color:#fff;font-size:13px;opacity:0.9;">${escapeHtml(caption)}</div>` : ''}
    </div>
  `;
  modalRoot.querySelector('#lb-backdrop').addEventListener('click', () => {
    modalRoot.classList.remove('active');
    modalRoot.innerHTML = '';
  });
}
