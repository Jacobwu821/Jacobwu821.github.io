/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Application Entry & Orchestrator
   Wires 4 Workspaces, 3D Celestial Sphere, Time-Lapse Cinema Loop & Hotkeys
   ========================================================================== */

import { store } from './store.js';
import { initAmbientBackground } from './ui/ambient-bg.js';
import { GraphCanvasController } from './ui/canvas.js';
import {
  closePopovers,
  openCommandPaletteModal,
  openDatasetPickerModal,
  openEdgePopover,
  openImageLightbox,
  openLinkTypePopover,
  openMoreDropdown,
  openShortcutsModal,
  showToast,
} from './ui/dialogs.js';
import { openEditorModal } from './ui/editor-modal.js';
import { renderHeader } from './ui/header.js';
import { renderInsightsStage } from './ui/insights-view.js';
import { renderInspector } from './ui/inspector.js';
import { renderSidebar } from './ui/sidebar.js';
import { renderStudioStage } from './ui/studio-view.js';
import { renderTableStage } from './ui/table-view.js';
import {
  exportBibtexFile,
  exportGraphSnapshot,
  exportJsonBackup,
  exportMarkdownReview,
  parseBibtex,
} from './utils/io.js';

const headerEl = document.getElementById('app-header');
const sidebarEl = document.getElementById('app-sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const ambientCanvas = document.getElementById('ambient-canvas');
const graphStageEl = document.getElementById('graph-stage');
const tableStageEl = document.getElementById('table-stage');
const insightsStageEl = document.getElementById('insights-stage');
const studioStageEl = document.getElementById('studio-stage');
const inspectorEl = document.getElementById('app-inspector');
const modalRoot = document.getElementById('modal-root');
const popoverRoot = document.getElementById('popover-root');
const toastRoot = document.getElementById('toast-root');

// Hidden file inputs for JSON / BibTeX import
const jsonFileInput = document.createElement('input');
jsonFileInput.type = 'file';
jsonFileInput.accept = '.json,application/json';
jsonFileInput.style.display = 'none';
document.body.appendChild(jsonFileInput);

const bibFileInput = document.createElement('input');
bibFileInput.type = 'file';
bibFileInput.accept = '.bib,.txt';
bibFileInput.style.display = 'none';
document.body.appendChild(bibFileInput);

const toast = (msg) => showToast(toastRoot, msg);

// Apply persisted theme immediately
document.documentElement.setAttribute('data-theme', store.state.theme);
initAmbientBackground(ambientCanvas);

let canvasCtrl = null;

const actions = {
  toast,
  openEditor: (node) =>
    openEditorModal(modalRoot, node, {
      onToast: toast,
      onClose: () => {},
    }),
  openCommandPalette: () => openCommandPaletteModal(modalRoot, actions),
  openDatasetPicker: () => openDatasetPickerModal(modalRoot, toast),
  openShortcuts: () => openShortcutsModal(modalRoot),
  openLightbox: (url, caption) => openImageLightbox(modalRoot, url, caption),
  openMoreMenu: (anchor) => openMoreDropdown(popoverRoot, anchor, actions),
  centerOnNode: (id) => canvasCtrl?.centerOnNode(id),
  undo: () => {
    if (store.undo()) toast('已撤销上一步操作');
    else toast('暂无可撤销的历史记录');
  },
  redo: () => {
    if (store.redo()) toast('已重做操作');
    else toast('暂无可重做的记录');
  },
  exportJson: () => {
    exportJsonBackup(store.state);
    toast('已导出 JSON 完整备份');
  },
  exportBibtex: () => {
    const { nodes } = store.getFilteredData();
    exportBibtexFile(nodes, store.state.datasetId || 'jingwei');
    toast(`已导出 ${nodes.length} 条 BibTeX 文献记录`);
  },
  exportMarkdown: () => {
    const { nodes, edges } = store.getFilteredData();
    exportMarkdownReview(nodes, edges, store.state.datasetName || '学术脉络综述');
    toast('已按研究脉络导出结构化 Markdown 综述');
  },
  exportSnapshot: () => {
    if (store.state.activeView !== 'graph') {
      store.setView('graph');
    }
    const kind = exportGraphSnapshot('svg');
    if (kind === 'png-3d') toast('已导出 3D 浑天星盘高清 PNG 图像');
    else if (kind === 'svg') toast('已导出高清矢量 SVG 星图');
  },
  triggerJsonImport: () => jsonFileInput.click(),
  triggerBibImport: () => bibFileInput.click(),
};

canvasCtrl = new GraphCanvasController(graphStageEl, {
  onCreateNode: () => actions.openEditor(null),
  onOpenLinkPopover: (srcId, tgtId, x, y) =>
    openLinkTypePopover(popoverRoot, srcId, tgtId, x, y, toast),
  onEdgeClick: (edge, x, y) => openEdgePopover(popoverRoot, edge, x, y, toast),
  onOpenCompare: () => {
    store.setTableMode('compare');
    store.setView('table');
  },
});

// Time-Lapse Evolution Cinema Playback Loop
let timelapseTimer = null;
function syncTimelapseTimer() {
  clearInterval(timelapseTimer);
  timelapseTimer = null;
  if (store.state.timelapseActive && store.state.timelapsePlaying) {
    const intervalMs = Math.round(1650 / (store.state.timelapseSpeed || 1));
    timelapseTimer = setInterval(() => {
      const advanced = store.stepTimelapse(1);
      if (!advanced) {
        toast('学科演化时光机已播放至最新前沿纪元');
      }
    }, intervalMs);
  }
}

function renderAll(reason = 'change') {
  const view = store.state.activeView;
  graphStageEl.classList.toggle('hidden', view !== 'graph');
  tableStageEl.classList.toggle('hidden', view !== 'table');
  insightsStageEl.classList.toggle('hidden', view !== 'insights');
  studioStageEl.classList.toggle('hidden', view !== 'studio');

  renderHeader(headerEl, actions);
  renderSidebar(sidebarEl, sidebarBackdrop);
  renderInspector(inspectorEl, actions);

  if (view === 'graph') {
    canvasCtrl.render(reason);
  } else {
    // Pause 3D / force loops when in another workspace
    canvasCtrl.render(reason);
    if (view === 'table') renderTableStage(tableStageEl, actions);
    if (view === 'insights') renderInsightsStage(insightsStageEl, actions);
    if (view === 'studio') renderStudioStage(studioStageEl, actions);
  }

  if (reason === 'timelapse' || reason === 'view' || reason === 'dataset') {
    syncTimelapseTimer();
  }
}

store.subscribe((_, reason) => renderAll(reason));

// Outside click closes popovers
window.addEventListener('click', (e) => {
  if (
    !e.target.closest('.dropdown-menu') &&
    !e.target.closest('.link-popover') &&
    !e.target.closest('#more-menu-btn')
  ) {
    closePopovers(popoverRoot);
  }
});

sidebarBackdrop.addEventListener('click', () => store.toggleSidebar(true));

// File import handlers
jsonFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!Array.isArray(parsed.nodes)) throw new Error('格式缺少 nodes 数组');
      store.importData(
        parsed.nodes,
        parsed.edges || [],
        parsed.datasetName || file.name.replace(/\.json$/i, ''),
        false
      );
      toast(`已导入 ${parsed.nodes.length} 个条目`);
    } catch (err) {
      toast(`JSON 导入失败：${err.message}`);
    }
    jsonFileInput.value = '';
  };
  reader.readAsText(file);
});

bibFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const entries = parseBibtex(String(reader.result));
    if (!entries.length) {
      toast('未在文件中解析到有效的 BibTeX 条目');
    } else {
      store.importData(entries, [], store.state.datasetName, true);
      toast(`成功导入 ${entries.length} 篇 BibTeX 文献`);
    }
    bibFileInput.value = '';
  };
  reader.readAsText(file);
});

// Global Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  const isEditingInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  const mod = e.metaKey || e.ctrlKey;

  if (mod && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    actions.openCommandPalette();
    return;
  }

  if (mod && e.key.toLowerCase() === 'z' && !isEditingInput && !modalRoot.classList.contains('active')) {
    e.preventDefault();
    if (e.shiftKey) actions.redo();
    else actions.undo();
    return;
  }

  if (mod && e.key.toLowerCase() === 'y' && !isEditingInput && !modalRoot.classList.contains('active')) {
    e.preventDefault();
    actions.redo();
    return;
  }

  if (e.key === 'Escape') {
    if (modalRoot.classList.contains('active')) {
      modalRoot.classList.remove('active');
      modalRoot.innerHTML = '';
      return;
    }
    if (popoverRoot.innerHTML) {
      closePopovers(popoverRoot);
      return;
    }
    if (store.state.linkMode) {
      store.toggleLinkMode(false);
      return;
    }
    if (store.state.boxSelectMode) {
      store.toggleBoxSelectMode(false);
      return;
    }
    if (store.state.timelapseActive) {
      store.exitTimelapse();
      return;
    }
    if (store.state.traceNodeId) {
      store.setTraceNode(null);
      return;
    }
    if (store.state.selectedIds.size > 0) {
      store.clearMultiSelection();
      return;
    }
    if (store.state.selectedNodeId) {
      store.selectNode(null);
    }
    return;
  }

  if (isEditingInput || modalRoot.classList.contains('active')) return;

  const k = e.key.toLowerCase();
  if (k === '/') {
    e.preventDefault();
    document.getElementById('global-search-input')?.focus();
  } else if (k === 'n') {
    e.preventDefault();
    actions.openEditor(null);
  } else if (k === '1') {
    store.setView('graph');
  } else if (k === '2') {
    store.setView('table');
  } else if (k === '3') {
    store.setView('insights');
  } else if (k === '4') {
    store.setView('studio');
  } else if (k === 'g') {
    store.setView('graph');
    store.setGraphLayout(store.state.graphLayout === 'celestial' ? 'branch' : 'celestial');
  } else if (k === 'p') {
    e.preventDefault();
    store.toggleTimelapsePlay();
  } else if (k === 'm') {
    if (store.state.activeView !== 'graph' || store.state.graphLayout === 'branch' || store.state.graphLayout === 'celestial') {
      store.setView('graph');
      store.setGraphLayout('force');
    }
    store.toggleBoxSelectMode();
  } else if (k === 'l') {
    if (store.state.activeView === 'graph' && store.state.graphLayout !== 'branch') {
      store.toggleLinkMode();
    } else {
      store.setView('graph');
      store.setGraphLayout('force');
      store.toggleLinkMode(true);
    }
  } else if (k === 'f') {
    canvasCtrl.fitToView(true);
  } else if (k === 't') {
    store.setView('graph');
    store.setGraphLayout(store.state.graphLayout === 'timeline' ? 'force' : 'timeline');
  } else if (k === 'e' && store.state.selectedNodeId) {
    e.preventDefault();
    actions.openEditor(store.getNode(store.state.selectedNodeId));
  }
});

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    renderSidebar(sidebarEl, sidebarBackdrop);
    if (store.state.activeView === 'graph') canvasCtrl.onResize();
  }, 160);
});

// Initial render
renderAll('init');

window.addEventListener('load', () => {
  if (window.katex) {
    renderAll('katex');
  }
});
