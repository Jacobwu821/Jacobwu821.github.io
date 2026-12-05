/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Top Application Header
   4 Primary Workspaces + Dataset Pill + Global Search (⌘K) + 4 Mineral Themes
   ========================================================================== */

import { THEMES, WORKSPACES } from '../constants.js';
import { store } from '../store.js';
import { icon } from '../utils/icons.js';
import { escapeHtml } from '../utils/math.js';

export function renderHeader(container, actions) {
  const s = store.state;
  const activeSearchVal = s.searchQuery || '';

  const existingInput = container.querySelector('#global-search-input');
  const isTyping = existingInput && document.activeElement === existingInput;

  if (!isTyping) {
    container.innerHTML = `
      <div class="header-left">
        <button class="icon-btn ${!s.sidebarCollapsed ? 'active' : ''}" id="toggle-sidebar-btn" title="展开/收起左侧光谱筛选栏">
          ${icon('sidebar')}
        </button>

        <div class="brand-lockup">
          <div class="brand-mark">${icon('logo')}</div>
          <div class="brand-text">
            <span class="brand-title">经纬 · 天枢</span>
            <span class="brand-edition">3.0</span>
          </div>
        </div>

        <div class="segmented" role="tablist" aria-label="四大工作台切换">
          ${WORKSPACES.map(
            (ws) => `
            <button
              class="segmented-btn ${s.activeView === ws.id ? 'active' : ''}"
              data-view="${ws.id}"
              role="tab"
              title="${ws.fullLabel} (快捷键 ${ws.key})"
            >
              ${icon(ws.icon)}
              <span class="nav-label-text">${ws.label}</span>
            </button>`
          ).join('')}
        </div>

        <button class="dataset-pill" id="dataset-switch-btn" title="切换预置学科星图知识库">
          <span class="dot"></span>
          <span>${escapeHtml(s.datasetName)}</span>
        </button>
      </div>

      <div class="header-center">
        <div class="search-box">
          <span style="color:var(--text-muted);display:inline-flex;">${icon('search')}</span>
          <input
            type="text"
            id="global-search-input"
            placeholder="搜索标题、作者、公式、双链或标签…"
            value="${escapeHtml(activeSearchVal)}"
            autocomplete="off"
          />
          ${
            activeSearchVal
              ? `<button class="search-clear" id="search-clear-btn" title="清空搜索">${icon('close')}</button>`
              : `<button class="kbd" id="open-cmd-btn" title="打开全局命令面板 (⌘K)">⌘K</button>`
          }
        </div>
      </div>

      <div class="header-right">
        <div class="theme-switcher" role="radiogroup" aria-label="矿物与星象主题">
          ${THEMES.map(
            (th) => `
            <button
              class="theme-dot ${s.theme === th.id ? 'active' : ''}"
              data-theme-pick="${th.id}"
              title="${th.name} · ${th.subtitle}"
              aria-label="${th.name}"
            ></button>`
          ).join('')}
        </div>

        <button class="btn btn-primary" id="new-entry-btn" title="新建文献/概念/方法/问题 (N)">
          ${icon('plus')} 新建
        </button>

        <button class="icon-btn" id="more-menu-btn" title="导入导出、时光机与更多工具">
          ${icon('more')}
        </button>
      </div>
    `;

    container.querySelector('#toggle-sidebar-btn')?.addEventListener('click', () => {
      store.toggleSidebar();
    });

    container.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => store.setView(btn.dataset.view));
    });

    container.querySelector('#dataset-switch-btn')?.addEventListener('click', () => {
      actions.openDatasetPicker();
    });

    const input = container.querySelector('#global-search-input');
    input?.addEventListener('input', (e) => {
      store.setSearch(e.target.value);
    });

    container.querySelector('#search-clear-btn')?.addEventListener('click', () => {
      store.setSearch('');
      container.querySelector('#global-search-input')?.focus();
    });

    container.querySelector('#open-cmd-btn')?.addEventListener('click', () => {
      actions.openCommandPalette();
    });

    container.querySelectorAll('[data-theme-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = btn.dataset.themePick;
        store.setTheme(picked);
        const label = THEMES.find((t) => t.id === picked)?.name || picked;
        actions.toast(`已切换至「${label}」矿物主题`);
      });
    });

    container.querySelector('#new-entry-btn')?.addEventListener('click', () => {
      actions.openEditor(null);
    });

    container.querySelector('#more-menu-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      actions.openMoreMenu(e.currentTarget);
    });
  } else {
    container.querySelector('#toggle-sidebar-btn')?.classList.toggle('active', !s.sidebarCollapsed);
    container.querySelectorAll('[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === s.activeView);
    });
  }
}
