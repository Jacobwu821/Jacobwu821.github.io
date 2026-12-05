/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Workspace 4: Deep Studio & Flashcards
   Sub-Mode 1: Bi-directional [[WikiLink]] + KaTeX Split-Pane Deep Reading Studio
               (with `[[` live autocomplete & automatic Backlinks discovery!)
   Sub-Mode 2: 3D Perspective-Flip Scholarly Flashcard Deck (Equations & Insights)
   ========================================================================== */

import { NODE_TYPES, READING_STATE_LIST } from '../constants.js';
import { store } from '../store.js';
import { icon, statusRingSvg } from '../utils/icons.js';
import { escapeHtml, findBacklinks, renderLatex, renderMathText } from '../utils/math.js';

let activeFlashIdx = 0;
let flashFilter = 'all'; // 'all' | 'equation' | 'insight' | 'review'
let isCardFlipped = false;

export function renderStudioStage(container, actions) {
  const s = store.state;
  const visible = s.activeView === 'studio';
  container.classList.toggle('hidden', !visible);
  container.classList.toggle('inspector-open', Boolean(s.selectedNodeId));
  if (!visible) return;

  // Avoid wiping studio textarea while user is actively typing notes!
  const activeTag = document.activeElement?.id;
  if (activeTag === 'studio-notes-input' || activeTag === 'studio-summary-input') {
    _refreshStudioLivePreview(container);
    return;
  }

  const allNodes = s.nodes;
  const deck = _buildFlashcardDeck(allNodes, s.flashcardMastery);
  const masteredCount = deck.filter((c) => s.flashcardMastery[c.key] === 'easy').length;

  container.innerHTML = `
    <div class="stage-header">
      <div class="stage-title-group">
        <h2>沉浸双链研读与公式闪卡舱</h2>
        <span>支持 <code>[[节点名称]]</code> 双向链接自动补全、反向引用聚合与 3D 公式记忆卡</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <div class="segmented">
          <button class="segmented-btn ${s.studioMode === 'notes' ? 'active' : ''}" data-smode="notes">
            ${icon('book')} 双链精读台
          </button>
          <button class="segmented-btn ${s.studioMode === 'flashcards' ? 'active' : ''}" data-smode="flashcards">
            ${icon('cards')} 公式与洞见闪卡 (${masteredCount}/${deck.length})
          </button>
        </div>
      </div>
    </div>

    ${
      allNodes.length === 0
        ? `<div class="empty-state">
            <h3>精读舱暂无文献条目</h3>
            <p>新建第一篇文献或切换预置学科星图即可开启双链笔记与公式闪卡。</p>
            <button class="btn btn-primary" id="studio-empty-add">${icon('plus')} 新建条目</button>
          </div>`
        : s.studioMode === 'notes'
          ? _renderNotesStudioHtml(s)
          : _renderFlashcardsHtml(deck, s.flashcardMastery)
    }
  `;

  container.querySelectorAll('[data-smode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      isCardFlipped = false;
      store.setStudioMode(btn.dataset.smode);
    });
  });

  container.querySelector('#studio-empty-add')?.addEventListener('click', () => {
    actions.openEditor(null);
  });

  if (s.studioMode === 'notes' && allNodes.length > 0) {
    _bindNotesStudioEvents(container, actions);
  } else if (s.studioMode === 'flashcards' && allNodes.length > 0) {
    _bindFlashcardEvents(container, deck, actions);
  }
}

/* ==========================================================================
   Sub-Mode 1: Bi-directional [[WikiLink]] Split-Pane Deep Reading Studio
   ========================================================================== */
function _renderNotesStudioHtml(s) {
  const allNodes = s.nodes;
  const current = store.getNode(s.studioNodeId) || allNodes[0];
  const t = NODE_TYPES[current.type] || NODE_TYPES.paper;
  const backlinks = findBacklinks(current, allNodes);

  return `
    <div class="studio-shell">
      <!-- Left Document Switcher Rail -->
      <aside class="studio-doc-list">
        <div style="font-size:11px;font-weight:700;color:var(--text-muted);padding:4px 8px;letter-spacing:0.06em;">
          知识库条目 (${allNodes.length})
        </div>
        ${allNodes
          .map((n) => {
            const nt = NODE_TYPES[n.type] || NODE_TYPES.paper;
            const active = n.id === current.id;
            const blCount = findBacklinks(n, allNodes).length;
            return `
              <button class="studio-doc-item ${active ? 'active' : ''}" data-pick-studio-doc="${n.id}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
                  <span style="display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                    ${statusRingSvg(n.status, `var(${nt.colorVar})`)}
                    <span>${escapeHtml(n.shortTitle || n.title)}</span>
                  </span>
                  ${n.year ? `<span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);">${n.year}</span>` : ''}
                </div>
                <div style="font-size:11px;color:var(--text-muted);display:flex;gap:8px;padding-left:18px;">
                  <span>${nt.label}</span>
                  ${n.equations?.length ? `<span>· ${n.equations.length} 公式</span>` : ''}
                  ${blCount ? `<span style="color:var(--accent);">· ${blCount} 反链</span>` : ''}
                </div>
              </button>
            `;
          })
          .join('')}
      </aside>

      <!-- Main Split-Pane Editorial Workbench -->
      <div class="studio-workbench" data-current-doc="${current.id}">
        <div class="studio-workbench-head">
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
              <span class="type-badge" style="--node-color:var(${t.colorVar});--node-soft:var(${t.softVar});">${t.label}</span>
              <span style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);">${current.year || ''} ${current.venue ? `· ${escapeHtml(current.venue)}` : ''}</span>
            </div>
            <h3 style="margin:0;font-family:var(--font-serif);font-size:19px;font-weight:700;">${renderMathText(current.title)}</h3>
          </div>

          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="segmented">
              ${READING_STATE_LIST.map(
                (st) => `
                <button class="segmented-btn ${current.status === st.id ? 'active' : ''}" data-studio-status="${st.id}" style="padding:4px 9px;font-size:11.5px;">
                  ${st.label}
                </button>`
              ).join('')}
            </div>
            <button class="btn btn-sm" id="studio-trace-btn">${icon('trace')} 星图溯源</button>
            <button class="btn btn-sm" id="studio-full-edit-btn">${icon('edit')} 元数据与公式</button>
          </div>
        </div>

        <div class="studio-split">
          <!-- Left: Markdown + LaTeX + [[WikiLink]] Editor -->
          <div class="studio-editor-pane">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <label class="form-label" style="margin:0;">核心洞察提炼（支持 $LaTeX$ 与 [[双链]]）</label>
              <span style="font-size:11px;color:var(--type-concept);" id="studio-autosave-hint">✓ 实时自动保存</span>
            </div>
            <textarea
              id="studio-summary-input"
              class="form-textarea"
              style="min-height:84px;"
              placeholder="用精炼语言概括核心思想或物理图像…"
            >${escapeHtml(current.summary || '')}</textarea>

            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:4px;">
              <label class="form-label" style="margin:0;">深度研读双链笔记（输入 <code>[[</code> 呼出节点补全）</label>
              <button type="button" class="btn btn-xs btn-soft" id="insert-wikilink-btn">+ 插入 [[双链]]</button>
            </div>
            <textarea
              id="studio-notes-input"
              class="studio-textarea"
              placeholder="记录推导细节、实验条件对比，使用 [[节点名称]] 与其他文献或概念建立双向思维连接…"
            >${escapeHtml(current.notes || '')}</textarea>

            <div id="wikilink-suggest-box" class="wikilink-suggest hidden"></div>
          </div>

          <!-- Right: Live Editorial Render + Equations + Bi-directional Backlinks -->
          <div class="studio-preview-pane" id="studio-live-preview">
            ${_buildStudioPreviewInner(current, allNodes, backlinks)}
          </div>
        </div>
      </div>
    </div>
  `;
}

function _buildStudioPreviewInner(current, allNodes, backlinks) {
  return `
    <div class="inspector-callout">
      <div class="inspector-section-title" style="color:var(--accent);">核心洞察预览</div>
      <div class="inspector-prose">${current.summary ? renderMathText(current.summary, allNodes) : '<span style="color:var(--text-muted);">尚未填写核心洞察…</span>'}</div>
    </div>

    ${
      current.equations?.length
        ? `<div>
            <div class="inspector-section-title">核心数学公式 (${current.equations.length})</div>
            <div class="equation-list">
              ${current.equations
                .map(
                  (eq) => `
                <div class="equation-card">
                  ${eq.label ? `<div class="equation-card-label" style="margin-bottom:6px;">${escapeHtml(eq.label)}</div>` : ''}
                  <div class="equation-render">${renderLatex(eq.latex, true)}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    <div>
      <div class="inspector-section-title">双链研读笔记渲染</div>
      <div class="inspector-prose" style="padding:14px 16px;border-radius:12px;background:var(--bg-surface-muted);min-height:110px;">${
        current.notes
          ? renderMathText(current.notes, allNodes)
          : '<span style="color:var(--text-muted);">在左侧输入研究笔记，使用 [[条目名]] 即可生成可点击跳转的知识双链胶囊…</span>'
      }</div>
    </div>

    <div>
      <div class="inspector-section-title">
        <span>双向反向链接 · Backlinks (${backlinks.length})</span>
        <span style="font-weight:400;text-transform:none;">哪些笔记引用了本文</span>
      </div>
      ${
        backlinks.length === 0
          ? `<div style="font-size:12px;color:var(--text-muted);padding:10px 12px;border-radius:10px;border:1px dashed var(--border-default);">
              暂未在其他条目的笔记中检测到 <code>[[${escapeHtml(current.shortTitle || current.title)}]]</code> 引用。
            </div>`
          : `<div class="rel-cards">
              ${backlinks
                .map(
                  (bn) => `
                <div class="rel-card" data-jump-studio-doc="${bn.id}">
                  <div class="rel-card-main">
                    <div class="rel-card-tag" style="color:var(--accent);">⟡ 提及于「${escapeHtml(bn.shortTitle || bn.title)}」(${bn.year || '—'})</div>
                    <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${escapeHtml((bn.notes || bn.summary || '').slice(0, 96))}…</div>
                  </div>
                </div>`
                )
                .join('')}
            </div>`
      }
    </div>
  `;
}

function _refreshStudioLivePreview(container) {
  const s = store.state;
  const current = store.getNode(s.studioNodeId) || s.nodes[0];
  const previewEl = container.querySelector('#studio-live-preview');
  if (!current || !previewEl) return;
  const backlinks = findBacklinks(current, s.nodes);
  previewEl.innerHTML = _buildStudioPreviewInner(current, s.nodes, backlinks);
  _bindPreviewWikiClicks(previewEl, current);
}

function _bindPreviewWikiClicks(previewEl, current) {
  previewEl.querySelectorAll('[data-wiki-id]').forEach((chip) => {
    chip.addEventListener('click', () => {
      store.setStudioNode(chip.dataset.wikiId);
    });
  });

  previewEl.querySelectorAll('[data-wiki-create]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const title = chip.dataset.wikiCreate;
      const created = store.saveNode({
        type: 'concept',
        title,
        shortTitle: title.slice(0, 18),
        year: current.year,
        status: 'unread',
        tags: ['双链衍生'],
      });
      store.addEdge(current.id, created.id, 'explores_concept', '由精读双链笔记创建');
      store.setStudioNode(created.id);
    });
  });

  previewEl.querySelectorAll('[data-jump-studio-doc]').forEach((card) => {
    card.addEventListener('click', () => {
      store.setStudioNode(card.dataset.jumpStudioDoc);
    });
  });
}

function _bindNotesStudioEvents(container, actions) {
  const s = store.state;
  const current = store.getNode(s.studioNodeId) || s.nodes[0];
  if (!current) return;

  container.querySelectorAll('[data-pick-studio-doc]').forEach((btn) => {
    btn.addEventListener('click', () => store.setStudioNode(btn.dataset.pickStudioDoc));
  });

  container.querySelectorAll('[data-studio-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.patchNode(current.id, { status: btn.dataset.studioStatus });
    });
  });

  container.querySelector('#studio-trace-btn')?.addEventListener('click', () => {
    store.setTraceNode(current.id);
    actions.toast('已在星图中点亮该条目的溯源与演进脉络');
  });

  container.querySelector('#studio-full-edit-btn')?.addEventListener('click', () => {
    actions.openEditor(current);
  });

  const summaryInput = container.querySelector('#studio-summary-input');
  const notesInput = container.querySelector('#studio-notes-input');
  const suggestBox = container.querySelector('#wikilink-suggest-box');
  const previewEl = container.querySelector('#studio-live-preview');

  if (previewEl) _bindPreviewWikiClicks(previewEl, current);

  let saveTimer = null;
  const scheduleSave = () => {
    const hint = container.querySelector('#studio-autosave-hint');
    if (hint) hint.textContent = '保存中…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      store.patchNode(current.id, {
        summary: summaryInput.value,
        notes: notesInput.value,
      });
      const h2 = container.querySelector('#studio-autosave-hint');
      if (h2) h2.textContent = '✓ 已自动保存';
    }, 260);
  };

  summaryInput?.addEventListener('input', scheduleSave);

  const updateWikiAutocomplete = () => {
    const pos = notesInput.selectionStart || 0;
    const before = notesInput.value.slice(0, pos);
    const match = before.match(/\[\[([^\][\n]{0,28})$/);
    if (!match) {
      suggestBox.classList.add('hidden');
      return;
    }
    const query = match[1].toLowerCase();
    const candidates = s.nodes
      .filter(
        (n) =>
          n.id !== current.id &&
          ((n.shortTitle || '').toLowerCase().includes(query) ||
            n.title.toLowerCase().includes(query))
      )
      .slice(0, 7);

    if (!candidates.length) {
      suggestBox.classList.add('hidden');
      return;
    }

    suggestBox.classList.remove('hidden');
    suggestBox.innerHTML = candidates
      .map(
        (c) => `
      <button type="button" class="dropdown-item" data-insert-wiki="${escapeHtml(c.shortTitle || c.title)}">
        <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(c.shortTitle || c.title)}</span>
        <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);">${c.year || ''}</span>
      </button>`
      )
      .join('');

    suggestBox.querySelectorAll('[data-insert-wiki]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const label = btn.dataset.insertWiki;
        const startIdx = before.lastIndexOf('[[');
        const after = notesInput.value.slice(pos);
        notesInput.value = `${before.slice(0, startIdx)}[[${label}]]${after}`;
        suggestBox.classList.add('hidden');
        notesInput.focus();
        scheduleSave();
      });
    });
  };

  notesInput?.addEventListener('input', () => {
    scheduleSave();
    updateWikiAutocomplete();
  });

  container.querySelector('#insert-wikilink-btn')?.addEventListener('click', () => {
    const start = notesInput.selectionStart ?? notesInput.value.length;
    notesInput.value =
      notesInput.value.slice(0, start) + '[[' + notesInput.value.slice(start);
    notesInput.focus();
    notesInput.selectionStart = notesInput.selectionEnd = start + 2;
    updateWikiAutocomplete();
  });
}

/* ==========================================================================
   Sub-Mode 2: 3D Flip Equation & Insight Flashcard Deck
   ========================================================================== */
function _buildFlashcardDeck(nodes, masteryMap) {
  const cards = [];
  for (const n of nodes) {
    for (let i = 0; i < (n.equations || []).length; i++) {
      const eq = n.equations[i];
      const key = `eq:${n.id}:${i}`;
      cards.push({
        key,
        kind: 'equation',
        kindLabel: '核心公式推导卡',
        node: n,
        prompt: eq.label || `${n.shortTitle || n.title} 的核心数学表达`,
        subPrompt: `出自：${n.title} (${n.year || '—'})`,
        latex: eq.latex,
        answerText: n.summary || n.notes || '',
        mastery: masteryMap[key] || 'none',
      });
    }
    if (n.summary) {
      const key = `ins:${n.id}`;
      cards.push({
        key,
        kind: 'insight',
        kindLabel: '核心机制洞见卡',
        node: n,
        prompt: `「${n.shortTitle || n.title}」最核心的学术突破或方法机制是什么？`,
        subPrompt: `${n.authors || '核心条目'} · ${n.year || '—'} · ${n.venue || ''}`,
        latex: n.equations?.[0]?.latex || '',
        answerText: n.summary,
        mastery: masteryMap[key] || 'none',
      });
    }
  }
  return cards;
}

function _renderFlashcardsHtml(allDeck, masteryMap) {
  const filteredDeck = allDeck.filter((c) => {
    if (flashFilter === 'equation') return c.kind === 'equation';
    if (flashFilter === 'insight') return c.kind === 'insight';
    if (flashFilter === 'review') return masteryMap[c.key] !== 'easy';
    return true;
  });

  if (filteredDeck.length === 0) {
    return `
      <div class="flashcard-arena">
        <div class="segmented">
          <button class="segmented-btn ${flashFilter === 'all' ? 'active' : ''}" data-ffilter="all">全部 (${allDeck.length})</button>
          <button class="segmented-btn ${flashFilter === 'equation' ? 'active' : ''}" data-ffilter="equation">仅公式</button>
          <button class="segmented-btn ${flashFilter === 'insight' ? 'active' : ''}" data-ffilter="insight">仅洞见</button>
          <button class="segmented-btn ${flashFilter === 'review' ? 'active' : ''}" data-ffilter="review">待强化</button>
        </div>
        <div class="empty-state" style="padding:36px;">
          <h3>当前筛选分类下所有闪卡均已掌握！</h3>
          <p>你可以切换回「全部」卡片重温，或在文献中添加新公式。</p>
        </div>
      </div>
    `;
  }

  activeFlashIdx = ((activeFlashIdx % filteredDeck.length) + filteredDeck.length) % filteredDeck.length;
  const card = filteredDeck[activeFlashIdx];
  const t = NODE_TYPES[card.node.type] || NODE_TYPES.paper;
  const mState = masteryMap[card.key] || 'none';
  const mLabel =
    mState === 'easy' ? '✓ 已掌握' : mState === 'good' ? '熟悉' : mState === 'again' ? '需重温' : '未自测';

  return `
    <div class="flashcard-arena">
      <div style="width:100%;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div class="segmented">
          <button class="segmented-btn ${flashFilter === 'all' ? 'active' : ''}" data-ffilter="all">全部 (${allDeck.length})</button>
          <button class="segmented-btn ${flashFilter === 'equation' ? 'active' : ''}" data-ffilter="equation">核心公式</button>
          <button class="segmented-btn ${flashFilter === 'insight' ? 'active' : ''}" data-ffilter="insight">核心洞见</button>
          <button class="segmented-btn ${flashFilter === 'review' ? 'active' : ''}" data-ffilter="review">待攻克</button>
        </div>

        <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-secondary);">
          卡片 ${activeFlashIdx + 1} / ${filteredDeck.length} · 状态：<strong>${mLabel}</strong>
        </div>
      </div>

      <!-- 3D Flip Card -->
      <div class="flashcard-scene ${isCardFlipped ? 'flipped' : ''}" id="flashcard-scene" title="点击卡片翻转查看推导与答案">
        <div class="flashcard-inner">
          <!-- Front -->
          <div class="flashcard-face front">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span class="type-badge" style="--node-color:var(${t.colorVar});--node-soft:var(${t.softVar});">
                ${card.kindLabel}
              </span>
              <span style="font-size:12px;color:var(--text-muted);">点击卡片翻转正面 / 背面 ↻</span>
            </div>

            <div style="text-align:center;padding:18px 8px;">
              <div style="font-family:var(--font-serif);font-size:23px;font-weight:700;line-height:1.42;color:var(--text-primary);">
                ${renderMathText(card.prompt)}
              </div>
              <div style="margin-top:12px;font-size:13px;color:var(--text-muted);">
                ${escapeHtml(card.subPrompt)}
              </div>
            </div>

            <div style="display:flex;justify-content:center;gap:6px;">
              ${(card.node.tags || []).slice(0, 4).map((tg) => `<span class="tag-pill">#${escapeHtml(tg)}</span>`).join('')}
            </div>
          </div>

          <!-- Back -->
          <div class="flashcard-face back">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:12px;font-weight:700;color:var(--accent);">✦ 标准解答与核心表达</span>
              <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);">${escapeHtml(card.node.shortTitle || card.node.title)}</span>
            </div>

            <div style="display:flex;flex-direction:column;gap:14px;justify-content:center;flex:1;padding:10px 0;">
              ${
                card.latex
                  ? `<div style="padding:14px 16px;border-radius:14px;background:var(--equation-bg);border:1px solid var(--border-subtle);overflow-x:auto;text-align:center;font-size:16px;">
                      ${renderLatex(card.latex, true)}
                    </div>`
                  : ''
              }
              <div style="font-size:14px;line-height:1.7;color:var(--text-primary);">
                ${renderMathText(card.answerText, store.state.nodes)}
              </div>
            </div>

            <div style="font-size:11.5px;color:var(--text-muted);text-align:center;">
              在下方评估掌握程度以自动推进至下一张卡片
            </div>
          </div>
        </div>
      </div>

      <!-- Deck Navigation & Spaced Repetition Rating -->
      <div style="display:flex;align-items:center;justify-content:space-between;width:100%;flex-wrap:wrap;gap:10px;">
        <div style="display:flex;gap:8px;">
          <button class="btn" id="fc-prev-btn">← 上一张</button>
          <button class="btn" id="fc-flip-btn">翻转卡片</button>
          <button class="btn" id="fc-next-btn">下一张 →</button>
        </div>

        <div style="display:flex;gap:8px;">
          <button class="btn btn-danger" data-rate-card="again">模糊需重温</button>
          <button class="btn" data-rate-card="good">基本熟悉</button>
          <button class="btn btn-primary" data-rate-card="easy">✓ 完全掌握</button>
        </div>
      </div>
    </div>
  `;
}

function _bindFlashcardEvents(container, allDeck, actions) {
  const filteredDeck = allDeck.filter((c) => {
    if (flashFilter === 'equation') return c.kind === 'equation';
    if (flashFilter === 'insight') return c.kind === 'insight';
    if (flashFilter === 'review') return store.state.flashcardMastery[c.key] !== 'easy';
    return true;
  });

  container.querySelectorAll('[data-ffilter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      flashFilter = btn.dataset.ffilter;
      activeFlashIdx = 0;
      isCardFlipped = false;
      renderStudioStage(container, actions);
    });
  });

  const scene = container.querySelector('#flashcard-scene');
  const toggleFlip = () => {
    isCardFlipped = !isCardFlipped;
    scene?.classList.toggle('flipped', isCardFlipped);
  };

  scene?.addEventListener('click', toggleFlip);
  container.querySelector('#fc-flip-btn')?.addEventListener('click', toggleFlip);

  container.querySelector('#fc-prev-btn')?.addEventListener('click', () => {
    isCardFlipped = false;
    activeFlashIdx = (activeFlashIdx - 1 + Math.max(1, filteredDeck.length)) % Math.max(1, filteredDeck.length);
    renderStudioStage(container, actions);
  });

  container.querySelector('#fc-next-btn')?.addEventListener('click', () => {
    isCardFlipped = false;
    activeFlashIdx = (activeFlashIdx + 1) % Math.max(1, filteredDeck.length);
    renderStudioStage(container, actions);
  });

  container.querySelectorAll('[data-rate-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = filteredDeck[activeFlashIdx];
      if (!card) return;
      const rating = btn.dataset.rateCard;
      isCardFlipped = false;
      activeFlashIdx = (activeFlashIdx + 1) % Math.max(1, filteredDeck.length);
      store.setFlashcardMastery(card.key, rating);
      if (rating === 'easy') actions.toast('已标记为「完全掌握」✓');
    });
  });
}
