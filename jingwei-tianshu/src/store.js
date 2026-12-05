/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Reactive Store
   Features: Undo/Redo Stacks, Multi-Select Set, Time-Lapse Cinema State,
             3D Celestial Controls, Studio & Flashcard Mastery, LocalStorage Sync
   ========================================================================== */

import { STORAGE_KEY } from './constants.js';
import { PRESET_DATASETS } from './data/presets.js';
import {
  computeDegrees,
  computeScholarlyMetrics,
  traceLineage,
} from './utils/graph-analysis.js';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

class AtlasStore {
  constructor() {
    this.listeners = new Set();
    this.history = [];
    this.future = [];
    this.state = this._loadInitialState();
  }

  _loadInitialState() {
    const fallback = PRESET_DATASETS['llm-atlas'];
    let saved = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch {
      saved = null;
    }

    const nodes = Array.isArray(saved?.nodes) ? saved.nodes : clone(fallback.nodes);
    const edges = Array.isArray(saved?.edges) ? saved.edges : clone(fallback.edges);
    const years = nodes.map((n) => n.year).filter((y) => Number.isFinite(y));
    const minYear = years.length ? Math.min(...years) : 2000;
    const maxYear = years.length ? Math.max(...years) : new Date().getFullYear();

    return {
      datasetId: saved?.datasetId || fallback.id,
      datasetName: saved?.datasetName || fallback.name,
      theme: saved?.theme || 'ivory',
      nodes,
      edges,

      // Primary Workspace ('graph' | 'table' | 'insights' | 'studio')
      activeView: 'graph',
      tableMode: 'table', // 'table' | 'gallery' | 'compare'
      studioMode: 'notes', // 'notes' | 'flashcards'
      studioNodeId: nodes[0]?.id || null,

      // Graph Layout & Visual Toggles
      graphLayout: 'branch', // 'branch' | 'timeline' | 'force' | 'swimlane' | 'celestial'
      branchGrouping: 'thread', // 'thread' | 'type' | 'decade' | 'status'
      expandedClusters: new Set(['thread-0', 'thread-1']),
      showLabels: true,
      showNebula: true,
      showMinimap: true,
      celestialAutoRotate: true,
      linkMode: false,
      boxSelectMode: false,
      sidebarCollapsed: typeof window !== 'undefined' ? window.innerWidth <= 960 : false,

      // Selection, Multi-Select & Lineage Tracing
      selectedNodeId: null,
      selectedIds: new Set(), // for multi-select & comparison matrix
      traceNodeId: null,

      // Time-Lapse Evolution Cinema
      timelapseActive: false,
      timelapsePlaying: false,
      timelapseYear: maxYear,
      timelapseSpeed: 1, // 0.75 | 1 | 1.8

      // Filters & Search
      searchQuery: '',
      activeTypes: new Set(),
      activeStatuses: new Set(),
      activeTags: new Set(),
      activeRelationType: null,
      onlyOrphans: false,
      yearBounds: [minYear, maxYear],
      yearRange: [minYear, maxYear],

      // Table Sorting
      sortBy: 'year',
      sortDir: 'desc',

      // Persisted Force Positions & Flashcard Mastery
      nodePositions: saved?.nodePositions || {},
      flashcardMastery: saved?.flashcardMastery || {},
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _notify(reason = 'change') {
    this._persist();
    for (const fn of this.listeners) {
      fn(this.state, reason);
    }
  }

  _persist() {
    try {
      const payload = {
        datasetId: this.state.datasetId,
        datasetName: this.state.datasetName,
        theme: this.state.theme,
        nodes: this.state.nodes,
        edges: this.state.edges,
        nodePositions: this.state.nodePositions,
        flashcardMastery: this.state.flashcardMastery,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota overflow
    }
  }

  _pushHistory() {
    this.history.push({
      nodes: clone(this.state.nodes),
      edges: clone(this.state.edges),
      datasetName: this.state.datasetName,
      datasetId: this.state.datasetId,
    });
    if (this.history.length > 35) this.history.shift();
    this.future = [];
  }

  _recomputeYearBounds(resetRange = false) {
    const years = this.state.nodes.map((n) => n.year).filter((y) => Number.isFinite(y));
    const minY = years.length ? Math.min(...years) : 2000;
    const maxY = years.length ? Math.max(...years) : new Date().getFullYear();
    const prevBounds = this.state.yearBounds;
    const wasFull =
      this.state.yearRange[0] <= prevBounds[0] && this.state.yearRange[1] >= prevBounds[1];
    this.state.yearBounds = [minY, maxY];
    if (resetRange || wasFull) {
      this.state.yearRange = [minY, maxY];
    } else {
      this.state.yearRange = [
        Math.max(minY, this.state.yearRange[0]),
        Math.min(maxY, this.state.yearRange[1]),
      ];
    }
    this.state.timelapseYear = Math.min(maxY, Math.max(minY, this.state.timelapseYear));
  }

  undo() {
    if (!this.history.length) return false;
    this.future.push({
      nodes: clone(this.state.nodes),
      edges: clone(this.state.edges),
      datasetName: this.state.datasetName,
      datasetId: this.state.datasetId,
    });
    const snap = this.history.pop();
    this.state.nodes = snap.nodes;
    this.state.edges = snap.edges;
    this.state.datasetName = snap.datasetName;
    this.state.datasetId = snap.datasetId;
    this._sanitizeSelections();
    this._recomputeYearBounds(false);
    this._notify('data');
    return true;
  }

  redo() {
    if (!this.future.length) return false;
    this.history.push({
      nodes: clone(this.state.nodes),
      edges: clone(this.state.edges),
      datasetName: this.state.datasetName,
      datasetId: this.state.datasetId,
    });
    const snap = this.future.pop();
    this.state.nodes = snap.nodes;
    this.state.edges = snap.edges;
    this.state.datasetName = snap.datasetName;
    this.state.datasetId = snap.datasetId;
    this._sanitizeSelections();
    this._recomputeYearBounds(false);
    this._notify('data');
    return true;
  }

  _sanitizeSelections() {
    const valid = new Set(this.state.nodes.map((n) => n.id));
    if (this.state.selectedNodeId && !valid.has(this.state.selectedNodeId)) {
      this.state.selectedNodeId = null;
    }
    if (this.state.traceNodeId && !valid.has(this.state.traceNodeId)) {
      this.state.traceNodeId = null;
    }
    if (this.state.studioNodeId && !valid.has(this.state.studioNodeId)) {
      this.state.studioNodeId = this.state.nodes[0]?.id || null;
    }
    for (const id of [...this.state.selectedIds]) {
      if (!valid.has(id)) this.state.selectedIds.delete(id);
    }
  }

  getNode(id) {
    return this.state.nodes.find((n) => n.id === id) || null;
  }

  getFilteredData() {
    const {
      nodes,
      edges,
      searchQuery,
      activeTypes,
      activeStatuses,
      activeTags,
      onlyOrphans,
      yearRange,
      activeRelationType,
      timelapseActive,
      timelapseYear,
    } = this.state;

    const q = searchQuery.trim().toLowerCase();
    const allDegrees = computeDegrees(nodes, edges);
    const metrics = computeScholarlyMetrics(nodes, edges);

    const filteredNodes = nodes.filter((n) => {
      if (activeTypes.size > 0 && !activeTypes.has(n.type)) return false;
      if (activeStatuses.size > 0 && !activeStatuses.has(n.status)) return false;
      if (activeTags.size > 0) {
        const nodeTags = new Set(n.tags || []);
        let hit = false;
        for (const t of activeTags) {
          if (nodeTags.has(t)) hit = true;
        }
        if (!hit) return false;
      }
      if (onlyOrphans && (allDegrees.get(n.id) || 0) > 0) return false;
      if (Number.isFinite(n.year)) {
        if (n.year < yearRange[0] || n.year > yearRange[1]) return false;
        if (timelapseActive && n.year > timelapseYear) return false;
      }
      if (q) {
        const eqStr = (n.equations || []).map((e) => `${e.label} ${e.latex}`).join(' ');
        const hay = [
          n.title,
          n.shortTitle,
          n.authors,
          n.venue,
          n.doi,
          n.summary,
          n.notes,
          eqStr,
          ...(n.tags || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const visibleIds = new Set(filteredNodes.map((n) => n.id));
    const filteredEdges = edges.filter((e) => {
      if (!visibleIds.has(e.source) || !visibleIds.has(e.target)) return false;
      if (activeRelationType && e.type !== activeRelationType) return false;
      return true;
    });

    const degrees = computeDegrees(filteredNodes, filteredEdges);
    const lineage = traceLineage(this.state.traceNodeId, filteredNodes, filteredEdges);

    return { nodes: filteredNodes, edges: filteredEdges, degrees, metrics, lineage };
  }

  getDistinctYears() {
    const ys = [...new Set(this.state.nodes.map((n) => n.year).filter((y) => Number.isFinite(y)))];
    return ys.sort((a, b) => a - b);
  }

  // --- View & UI Chrome Mutations ---

  setTheme(themeId) {
    this.state.theme = themeId;
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', themeId);
    }
    this._notify('theme');
  }

  setView(view) {
    this.state.activeView = view;
    if (view !== 'graph' && this.state.timelapsePlaying) {
      this.state.timelapsePlaying = false;
    }
    if (view === 'studio' && !this.state.studioNodeId && this.state.nodes.length) {
      this.state.studioNodeId = this.state.selectedNodeId || this.state.nodes[0].id;
    }
    this._notify('view');
  }

  setTableMode(mode) {
    this.state.tableMode = mode;
    this._notify('view');
  }

  setStudioMode(mode) {
    this.state.studioMode = mode;
    this._notify('studio');
  }

  setStudioNode(id) {
    this.state.studioNodeId = id;
    this._notify('studio');
  }

  openInStudio(id) {
    this.state.studioNodeId = id;
    this.state.studioMode = 'notes';
    this.state.activeView = 'studio';
    this._notify('view');
  }

  setGraphLayout(layout) {
    this.state.graphLayout = layout;
    if (layout === 'branch' || layout === 'celestial') {
      this.state.boxSelectMode = false;
    }
    this._notify('layout');
  }

  setBranchGrouping(grouping) {
    this.state.branchGrouping = grouping;
    this.state.expandedClusters = new Set();
    this._notify('layout');
  }

  toggleCluster(clusterId) {
    if (this.state.expandedClusters.has(clusterId)) {
      this.state.expandedClusters.delete(clusterId);
    } else {
      this.state.expandedClusters.add(clusterId);
    }
    this._notify('cluster');
  }

  toggleLabels() {
    this.state.showLabels = !this.state.showLabels;
    this._notify('canvas');
  }

  toggleNebula() {
    this.state.showNebula = !this.state.showNebula;
    this._notify('canvas');
  }

  toggleMinimap() {
    this.state.showMinimap = !this.state.showMinimap;
    this._notify('canvas');
  }

  toggleCelestialRotate(forceVal) {
    this.state.celestialAutoRotate =
      typeof forceVal === 'boolean' ? forceVal : !this.state.celestialAutoRotate;
    this._notify('canvas');
  }

  toggleLinkMode(forceVal) {
    const next = typeof forceVal === 'boolean' ? forceVal : !this.state.linkMode;
    this.state.linkMode = next;
    if (next) this.state.boxSelectMode = false;
    this._notify('canvas');
  }

  toggleBoxSelectMode(forceVal) {
    const next = typeof forceVal === 'boolean' ? forceVal : !this.state.boxSelectMode;
    this.state.boxSelectMode = next;
    if (next) this.state.linkMode = false;
    this._notify('canvas');
  }

  toggleSidebar(forceVal) {
    this.state.sidebarCollapsed =
      typeof forceVal === 'boolean' ? forceVal : !this.state.sidebarCollapsed;
    this._notify('chrome');
  }

  // --- Selection & Multi-Select ---

  selectNode(id) {
    this.state.selectedNodeId = id;
    if (id) this.state.studioNodeId = id;
    this._notify('selection');
  }

  toggleMultiSelect(id) {
    if (!id) return;
    if (this.state.selectedIds.has(id)) {
      this.state.selectedIds.delete(id);
    } else {
      this.state.selectedIds.add(id);
    }
    this._notify('selection');
  }

  setMultiSelection(ids = []) {
    this.state.selectedIds = new Set(ids);
    this._notify('selection');
  }

  clearMultiSelection() {
    this.state.selectedIds.clear();
    this._notify('selection');
  }

  setTraceNode(id) {
    this.state.traceNodeId = this.state.traceNodeId === id ? null : id;
    if (this.state.traceNodeId) {
      this.state.selectedNodeId = this.state.traceNodeId;
      if (this.state.activeView !== 'graph') {
        this.state.activeView = 'graph';
      }
    }
    this._notify('trace');
  }

  // --- Time-Lapse Evolution Cinema ---

  startTimelapse() {
    const years = this.getDistinctYears();
    if (!years.length) return;
    this.state.activeView = 'graph';
    // Switch from branch to timeline or force/celestial if collapsed clusters would hide newly born nodes
    if (this.state.graphLayout === 'branch') {
      this.state.expandedClusters = new Set([
        'thread-0',
        'thread-1',
        'thread-2',
        'thread-isolated',
      ]);
    }
    if (!this.state.timelapseActive || this.state.timelapseYear >= years[years.length - 1]) {
      this.state.timelapseYear = years[0];
    }
    this.state.timelapseActive = true;
    this.state.timelapsePlaying = true;
    this._notify('timelapse');
  }

  toggleTimelapsePlay(forceVal) {
    if (!this.state.timelapseActive) {
      this.startTimelapse();
      return;
    }
    const years = this.getDistinctYears();
    const next = typeof forceVal === 'boolean' ? forceVal : !this.state.timelapsePlaying;
    if (next && years.length && this.state.timelapseYear >= years[years.length - 1]) {
      this.state.timelapseYear = years[0];
    }
    this.state.timelapsePlaying = next;
    this._notify('timelapse');
  }

  setTimelapseYear(year, pause = false) {
    this.state.timelapseYear = Number(year);
    if (pause) this.state.timelapsePlaying = false;
    this._notify('timelapse');
  }

  stepTimelapse(delta = 1) {
    const years = this.getDistinctYears();
    if (!years.length) return false;
    let idx = years.findIndex((y) => y >= this.state.timelapseYear);
    if (idx === -1) idx = years.length - 1;
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= years.length) {
      this.state.timelapsePlaying = false;
      this._notify('timelapse');
      return false;
    }
    this.state.timelapseYear = years[nextIdx];
    this._notify('timelapse');
    return true;
  }

  cycleTimelapseSpeed() {
    const speeds = [0.75, 1, 1.8];
    const idx = speeds.indexOf(this.state.timelapseSpeed);
    this.state.timelapseSpeed = speeds[(idx + 1) % speeds.length];
    this._notify('timelapse');
  }

  exitTimelapse() {
    this.state.timelapseActive = false;
    this.state.timelapsePlaying = false;
    this._notify('timelapse');
  }

  // --- Filters ---

  setSearch(query) {
    this.state.searchQuery = query;
    this._notify('filter');
  }

  toggleTypeFilter(typeId) {
    if (this.state.activeTypes.has(typeId)) this.state.activeTypes.delete(typeId);
    else this.state.activeTypes.add(typeId);
    this._notify('filter');
  }

  toggleStatusFilter(statusId) {
    if (this.state.activeStatuses.has(statusId)) this.state.activeStatuses.delete(statusId);
    else this.state.activeStatuses.add(statusId);
    this._notify('filter');
  }

  toggleTagFilter(tag) {
    if (this.state.activeTags.has(tag)) this.state.activeTags.delete(tag);
    else this.state.activeTags.add(tag);
    this._notify('filter');
  }

  toggleRelationFilter(relId) {
    this.state.activeRelationType = this.state.activeRelationType === relId ? null : relId;
    this._notify('filter');
  }

  toggleOnlyOrphans() {
    this.state.onlyOrphans = !this.state.onlyOrphans;
    this._notify('filter');
  }

  setYearRange(minY, maxY) {
    this.state.yearRange = [Math.min(minY, maxY), Math.max(minY, maxY)];
    this._notify('filter');
  }

  resetFilters() {
    this.state.searchQuery = '';
    this.state.activeTypes.clear();
    this.state.activeStatuses.clear();
    this.state.activeTags.clear();
    this.state.activeRelationType = null;
    this.state.onlyOrphans = false;
    this.state.yearRange = [...this.state.yearBounds];
    this._notify('filter');
  }

  hasActiveFilters() {
    const s = this.state;
    return (
      Boolean(s.searchQuery.trim()) ||
      s.activeTypes.size > 0 ||
      s.activeStatuses.size > 0 ||
      s.activeTags.size > 0 ||
      Boolean(s.activeRelationType) ||
      s.onlyOrphans ||
      s.yearRange[0] > s.yearBounds[0] ||
      s.yearRange[1] < s.yearBounds[1]
    );
  }

  setSort(col) {
    if (this.state.sortBy === col) {
      this.state.sortDir = this.state.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.state.sortBy = col;
      this.state.sortDir = col === 'year' || col === 'relations' || col === 'impact' ? 'desc' : 'asc';
    }
    this._notify('sort');
  }

  // --- Flashcards Mastery ---

  setFlashcardMastery(cardKey, level) {
    this.state.flashcardMastery[cardKey] = level;
    this._notify('studio');
  }

  // --- CRUD on Nodes & Edges ---

  saveNode(nodeData, inlineRelations = null) {
    this._pushHistory();
    const isEdit = Boolean(nodeData.id && this.getNode(nodeData.id));
    const id = isEdit ? nodeData.id : uid('n');

    const normalized = {
      id,
      type: nodeData.type || 'paper',
      title: (nodeData.title || '未命名条目').trim(),
      shortTitle: (nodeData.shortTitle || '').trim(),
      authors: (nodeData.authors || '').trim(),
      year: nodeData.year ? Number(nodeData.year) : new Date().getFullYear(),
      venue: (nodeData.venue || '').trim(),
      doi: (nodeData.doi || '').trim(),
      url: (nodeData.url || '').trim(),
      status: nodeData.status || 'unread',
      keystone: Boolean(nodeData.keystone),
      tags: Array.isArray(nodeData.tags) ? nodeData.tags : [],
      summary: (nodeData.summary || '').trim(),
      equations: Array.isArray(nodeData.equations) ? nodeData.equations : [],
      notes: (nodeData.notes || '').trim(),
      images: Array.isArray(nodeData.images) ? nodeData.images : [],
    };

    if (isEdit) {
      const idx = this.state.nodes.findIndex((n) => n.id === id);
      this.state.nodes[idx] = normalized;
    } else {
      this.state.nodes.push(normalized);
    }

    if (Array.isArray(inlineRelations)) {
      this.state.edges = this.state.edges.filter((e) => e.source !== id);
      for (const rel of inlineRelations) {
        let targetId = rel.targetId;
        if (!targetId && rel.newTargetTitle) {
          targetId = uid('n');
          this.state.nodes.push({
            id: targetId,
            type: rel.newTargetType || 'concept',
            title: rel.newTargetTitle.trim(),
            shortTitle: rel.newTargetTitle.trim().slice(0, 18),
            authors: '',
            year: normalized.year,
            venue: '',
            doi: '',
            url: '',
            status: 'unread',
            keystone: false,
            tags: [],
            summary: '',
            equations: [],
            notes: '',
            images: [],
          });
        }
        if (targetId && targetId !== id) {
          this.state.edges.push({
            id: rel.id || uid('e'),
            source: id,
            target: targetId,
            type: rel.type || 'builds_on',
            note: (rel.note || '').trim(),
          });
        }
      }
    }

    this.state.selectedNodeId = id;
    this.state.studioNodeId = id;
    this._recomputeYearBounds(false);
    this._notify('data');
    return normalized;
  }

  patchNode(id, patch) {
    const node = this.getNode(id);
    if (!node) return;
    this._pushHistory();
    Object.assign(node, patch);
    this._recomputeYearBounds(false);
    this._notify('data');
  }

  batchPatchNodes(ids, patch) {
    const targets = [...ids].map((id) => this.getNode(id)).filter(Boolean);
    if (!targets.length) return;
    this._pushHistory();
    for (const n of targets) {
      Object.assign(n, patch);
    }
    this._notify('data');
  }

  deleteNode(id) {
    if (!this.getNode(id)) return;
    this._pushHistory();
    this.state.nodes = this.state.nodes.filter((n) => n.id !== id);
    this.state.edges = this.state.edges.filter((e) => e.source !== id && e.target !== id);
    delete this.state.nodePositions[id];
    this._sanitizeSelections();
    this._recomputeYearBounds(false);
    this._notify('data');
  }

  addEdge(source, target, type = 'builds_on', note = '') {
    if (!source || !target || source === target) return null;
    const exists = this.state.edges.find(
      (e) => e.source === source && e.target === target && e.type === type
    );
    if (exists) return exists;
    this._pushHistory();
    const edge = { id: uid('e'), source, target, type, note };
    this.state.edges.push(edge);
    this._notify('data');
    return edge;
  }

  deleteEdge(edgeId) {
    this._pushHistory();
    this.state.edges = this.state.edges.filter((e) => e.id !== edgeId);
    this._notify('data');
  }

  setNodePosition(id, x, y, pinned = true) {
    this.state.nodePositions[id] = { x, y, pinned };
    this._persist();
  }

  clearPinnedPositions() {
    this.state.nodePositions = {};
    this._notify('relayout');
  }

  loadPreset(presetId) {
    const preset = PRESET_DATASETS[presetId];
    if (!preset) return;
    this._pushHistory();
    this.state.datasetId = preset.id;
    this.state.datasetName = preset.name;
    this.state.nodes = clone(preset.nodes);
    this.state.edges = clone(preset.edges);
    this.state.nodePositions = {};
    this.state.selectedNodeId = null;
    this.state.selectedIds.clear();
    this.state.traceNodeId = null;
    this.state.timelapseActive = false;
    this.state.timelapsePlaying = false;
    this.state.studioNodeId = this.state.nodes[0]?.id || null;
    this.state.expandedClusters = new Set(['thread-0', 'thread-1']);
    this.resetFilters();
    this._recomputeYearBounds(true);
    this._notify('dataset');
  }

  importData(nodes, edges, name = '导入的知识库', merge = false) {
    this._pushHistory();
    if (merge) {
      const existingIds = new Set(this.state.nodes.map((n) => n.id));
      for (const n of nodes) {
        if (!existingIds.has(n.id)) this.state.nodes.push(n);
      }
      const existingEdges = new Set(this.state.edges.map((e) => e.id));
      for (const e of edges) {
        if (!existingEdges.has(e.id)) this.state.edges.push(e);
      }
    } else {
      this.state.datasetId = 'custom';
      this.state.datasetName = name;
      this.state.nodes = clone(nodes);
      this.state.edges = clone(edges);
      this.state.nodePositions = {};
      this.state.selectedNodeId = null;
      this.state.selectedIds.clear();
      this.state.traceNodeId = null;
      this.state.timelapseActive = false;
      this.state.timelapsePlaying = false;
      this.state.studioNodeId = this.state.nodes[0]?.id || null;
      this.state.expandedClusters = new Set(['thread-0', 'thread-1']);
      this.resetFilters();
    }
    this._recomputeYearBounds(true);
    this._notify('dataset');
  }
}

export const store = new AtlasStore();
