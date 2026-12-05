/* ==========================================================================
   经纬 · 天枢 (Jingwei · Tianshu 3.0) — Create / Edit Knowledge Entry Modal
   Supports: DOI/arXiv Autofill, Live KaTeX Preview, & On-the-Fly Node Linking
   ========================================================================== */

import { NODE_TYPE_LIST, READING_STATE_LIST, RELATION_TYPE_LIST } from '../constants.js';
import { store } from '../store.js';
import { icon } from '../utils/icons.js';
import { fetchIdentifierMetadata } from '../utils/io.js';
import { escapeHtml, renderLatex } from '../utils/math.js';

export function openEditorModal(modalRoot, editingNode, { onToast, onClose }) {
  const isEdit = Boolean(editingNode);
  const draft = editingNode
    ? JSON.parse(JSON.stringify(editingNode))
    : {
        type: 'paper',
        title: '',
        shortTitle: '',
        authors: '',
        year: new Date().getFullYear(),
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
      };

  const draftRelations = isEdit
    ? store.state.edges
        .filter((e) => e.source === editingNode.id)
        .map((e) => ({
          id: e.id,
          type: e.type,
          targetId: e.target,
          note: e.note || '',
          newTargetTitle: '',
          newTargetType: 'concept',
        }))
    : [];

  const equationsText = (draft.equations || [])
    .map((eq) => `${eq.label ? `${eq.label} :: ` : ''}${eq.latex}`)
    .join('\n');

  const otherNodes = store.state.nodes.filter((n) => !isEdit || n.id !== editingNode.id);

  modalRoot.classList.add('active');
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="editor-backdrop">
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="${isEdit ? '编辑条目' : '新建条目'}">
        <div class="modal-header">
          <h3>${isEdit ? '编辑知识星图条目' : '新建知识星图条目'}</h3>
          <button class="icon-btn" id="editor-close-btn">${icon('close')}</button>
        </div>

        <form id="editor-form" class="modal-body">
          <div class="form-field">
            <label class="form-label">条目类型</label>
            <div class="type-selector-grid" id="editor-type-grid">
              ${NODE_TYPE_LIST.map(
                (t) => `
                <button type="button" class="type-select-btn ${draft.type === t.id ? 'active' : ''}" data-pick-type="${t.id}">
                  <span class="shape-dot shape-${t.id}"></span>
                  <span>${t.label}</span>
                </button>`
              ).join('')}
            </div>
          </div>

          <div class="form-field">
            <label class="form-label">
              <span>DOI 或 arXiv 编号</span>
              <span class="form-hint">例如 1706.03762 或 10.1103/PhysRevA.106.013501</span>
            </label>
            <div class="input-action-row">
              <input class="form-input" id="f-doi" placeholder="输入 DOI / arXiv ID，一键拉取标题、作者与摘要" value="${escapeHtml(draft.doi)}" />
              <button type="button" class="btn btn-soft" id="autofill-btn">${icon('sparkles')} 自动填充</button>
            </div>
          </div>

          <div class="form-field">
            <label class="form-label">标题 *</label>
            <input class="form-input" id="f-title" required placeholder="输入文献标题、核心概念、研究方法或开放问题…" value="${escapeHtml(draft.title)}" />
          </div>

          <div class="form-grid-3">
            <div class="form-field">
              <label class="form-label">作者</label>
              <input class="form-input" id="f-authors" placeholder="逗号分隔" value="${escapeHtml(draft.authors)}" />
            </div>
            <div class="form-field">
              <label class="form-label">年份</label>
              <input class="form-input" id="f-year" type="number" min="1800" max="2100" value="${draft.year || ''}" />
            </div>
            <div class="form-field">
              <label class="form-label">期刊 / 会议 / 出处</label>
              <input class="form-input" id="f-venue" placeholder="Nature / NeurIPS / Phys. Rev. A…" value="${escapeHtml(draft.venue)}" />
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-field">
              <label class="form-label">阅读深度</label>
              <select class="form-select" id="f-status">
                ${READING_STATE_LIST.map(
                  (st) => `<option value="${st.id}" ${draft.status === st.id ? 'selected' : ''}>${st.label}</option>`
                ).join('')}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label">主题标签 <span class="form-hint">逗号分隔</span></label>
              <input class="form-input" id="f-tags" placeholder="注意力机制, 腔QED, 里程碑" value="${escapeHtml((draft.tags || []).join(', '))}" />
            </div>
          </div>

          <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;user-select:none;">
            <input type="checkbox" id="f-keystone" ${draft.keystone ? 'checked' : ''} style="accent-color:var(--accent);width:15px;height:15px;" />
            <span><strong>标记为关键里程碑</strong>（在 2D/3D 星图中以鎏金光晕突出显示）</span>
          </label>

          <div class="form-field">
            <label class="form-label">
              <span>核心洞察 / 贡献摘要</span>
              <span class="form-hint">支持 $LaTeX$ 与 [[双链]]</span>
            </label>
            <textarea class="form-textarea" id="f-summary" placeholder="用 1–3 句话提炼最本质的思想突破或数学物理图像…">${escapeHtml(draft.summary)}</textarea>
          </div>

          <div class="form-field">
            <label class="form-label">
              <span>核心公式（将自动纳入 3D 公式闪卡库）</span>
              <span class="form-hint">每行一条，格式：公式名称 :: LaTeX</span>
            </label>
            <textarea class="form-textarea" id="f-equations" style="font-family:var(--font-mono);font-size:12.5px;min-height:68px;" placeholder="缩放点积注意力 :: \\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}(QK^\\top/\\sqrt{d_k})V">${escapeHtml(equationsText)}</textarea>
            <div id="f-eq-preview" style="display:flex;flex-direction:column;gap:6px;margin-top:4px;"></div>
          </div>

          <div class="form-field">
            <label class="form-label">研究笔记 <span class="form-hint">支持 $LaTeX$ 与 [[节点双链]]</span></label>
            <textarea class="form-textarea" id="f-notes" placeholder="记录批判性思考、与 [[其他文献]] 的异同或下一步实验设想…">${escapeHtml(draft.notes)}</textarea>
          </div>

          <div class="form-field">
            <div class="form-label">
              <span>脉络关联（本条目 → 上游目标）</span>
              <span class="form-hint">支持直接现场新建概念/方法/问题</span>
            </div>
            <div id="f-rel-list" style="display:flex;flex-direction:column;gap:7px;"></div>
            <div style="display:grid;grid-template-columns:112px 1fr 1fr auto;gap:7px;margin-top:6px;">
              <select class="form-select" id="rel-add-type" style="padding:7px 8px;font-size:12.5px;">
                ${RELATION_TYPE_LIST.map((r) => `<option value="${r.id}">${r.label}</option>`).join('')}
              </select>
              <select class="form-select" id="rel-add-target" style="padding:7px 8px;font-size:12.5px;">
                <option value="">— 选择已有条目 —</option>
                <option value="__new__">+ 现场创建新节点…</option>
                ${otherNodes.map((n) => `<option value="${n.id}">${escapeHtml(n.shortTitle || n.title)}</option>`).join('')}
              </select>
              <input class="form-input" id="rel-add-note" placeholder="关系说明（可选）" style="padding:7px 9px;font-size:12.5px;" />
              <button type="button" class="btn btn-sm" id="rel-add-btn">添加</button>
            </div>
            <div id="rel-inline-new-box" class="hidden" style="display:grid;grid-template-columns:112px 1fr;gap:7px;margin-top:6px;">
              <select class="form-select" id="rel-new-node-type" style="padding:7px 8px;font-size:12.5px;">
                <option value="concept">新建概念</option>
                <option value="method">新建方法</option>
                <option value="question">新建问题</option>
                <option value="paper">新建文献</option>
              </select>
              <input class="form-input" id="rel-new-node-title" placeholder="输入新节点名称，保存时自动创建并连线" style="padding:7px 9px;font-size:12.5px;" />
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-field">
              <label class="form-label">短标题 <span class="form-hint">星图与 3D 天球标签</span></label>
              <input class="form-input" id="f-short" placeholder="如 Transformer / FlashAttention" value="${escapeHtml(draft.shortTitle)}" />
            </div>
            <div class="form-field">
              <label class="form-label">原文链接 URL</label>
              <input class="form-input" id="f-url" placeholder="https://arxiv.org/abs/..." value="${escapeHtml(draft.url)}" />
            </div>
          </div>
        </form>

        <div class="modal-footer">
          <button type="button" class="btn" id="editor-cancel-btn">取消</button>
          <button type="submit" form="editor-form" class="btn btn-primary">${isEdit ? '保存更改' : '创建并汇入星图'}</button>
        </div>
      </div>
    </div>
  `;

  let selectedType = draft.type;

  const close = () => {
    modalRoot.classList.remove('active');
    modalRoot.innerHTML = '';
    onClose?.();
  };

  modalRoot.querySelector('#editor-close-btn').addEventListener('click', close);
  modalRoot.querySelector('#editor-cancel-btn').addEventListener('click', close);
  modalRoot.querySelector('#editor-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'editor-backdrop') close();
  });

  modalRoot.querySelectorAll('[data-pick-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedType = btn.dataset.pickType;
      modalRoot
        .querySelectorAll('[data-pick-type]')
        .forEach((b) => b.classList.toggle('active', b.dataset.pickType === selectedType));
    });
  });

  const eqInput = modalRoot.querySelector('#f-equations');
  const eqPreview = modalRoot.querySelector('#f-eq-preview');
  const parseEqLines = (raw) =>
    raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        if (line.includes('::')) {
          const [label, ...rest] = line.split('::');
          return { label: label.trim(), latex: rest.join('::').trim() };
        }
        return { label: '', latex: line };
      })
      .filter((x) => x.latex);

  const updateEqPreview = () => {
    const parsed = parseEqLines(eqInput.value);
    if (!parsed.length) {
      eqPreview.innerHTML = '';
      return;
    }
    eqPreview.innerHTML = parsed
      .map(
        (eq) => `
      <div class="equation-card" style="padding:8px 12px;">
        ${eq.label ? `<div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">${escapeHtml(eq.label)}</div>` : ''}
        <div class="equation-render" style="font-size:13.5px;">${renderLatex(eq.latex, true)}</div>
      </div>`
      )
      .join('');
  };
  eqInput.addEventListener('input', updateEqPreview);
  updateEqPreview();

  modalRoot.querySelector('#autofill-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const rawId = modalRoot.querySelector('#f-doi').value.trim();
    if (!rawId) {
      onToast('请先输入 DOI 或 arXiv 编号');
      return;
    }
    btn.disabled = true;
    btn.textContent = '拉取中…';
    try {
      const meta = await fetchIdentifierMetadata(rawId);
      if (meta.title) modalRoot.querySelector('#f-title').value = meta.title;
      if (meta.authors) modalRoot.querySelector('#f-authors').value = meta.authors;
      if (meta.year) modalRoot.querySelector('#f-year').value = meta.year;
      if (meta.venue) modalRoot.querySelector('#f-venue').value = meta.venue;
      if (meta.doi) modalRoot.querySelector('#f-doi').value = meta.doi;
      if (meta.url) modalRoot.querySelector('#f-url').value = meta.url;
      if (meta.summary && !modalRoot.querySelector('#f-summary').value.trim()) {
        modalRoot.querySelector('#f-summary').value = meta.summary;
      }
      onToast('已自动拉取并填充文献元数据');
    } catch (err) {
      onToast(`拉取未成功：${err.message || '请检查网络或编号格式'}`);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `${icon('sparkles')} 自动填充`;
    }
  });

  const relListEl = modalRoot.querySelector('#f-rel-list');
  const relTargetSelect = modalRoot.querySelector('#rel-add-target');
  const relNewBox = modalRoot.querySelector('#rel-inline-new-box');

  relTargetSelect.addEventListener('change', () => {
    relNewBox.classList.toggle('hidden', relTargetSelect.value !== '__new__');
  });

  const renderRelList = () => {
    if (!draftRelations.length) {
      relListEl.innerHTML = '';
      return;
    }
    relListEl.innerHTML = draftRelations
      .map((r, idx) => {
        const relDef = RELATION_TYPE_LIST.find((x) => x.id === r.type);
        const targetNode = r.targetId ? store.getNode(r.targetId) : null;
        const targetTitle = targetNode
          ? targetNode.shortTitle || targetNode.title
          : `[新建] ${r.newTargetTitle}`;
        return `
          <div class="inline-rel-row">
            <span style="font-weight:600;color:var(${relDef?.colorVar || '--accent'});">${relDef?.label || '相关'} →</span>
            <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(targetTitle)}</span>
            ${r.note ? `<span style="color:var(--text-muted);font-size:11.5px;">${escapeHtml(r.note)}</span>` : ''}
            <button type="button" class="icon-btn" style="width:24px;height:24px;" data-rm-rel="${idx}">${icon('close')}</button>
          </div>
        `;
      })
      .join('');
    relListEl.querySelectorAll('[data-rm-rel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftRelations.splice(Number(btn.dataset.rmRel), 1);
        renderRelList();
      });
    });
  };
  renderRelList();

  modalRoot.querySelector('#rel-add-btn').addEventListener('click', () => {
    const type = modalRoot.querySelector('#rel-add-type').value;
    const targetVal = relTargetSelect.value;
    const note = modalRoot.querySelector('#rel-add-note').value.trim();

    if (!targetVal) {
      onToast('请选择目标条目或选择“现场创建新节点”');
      return;
    }
    if (targetVal === '__new__') {
      const newTitle = modalRoot.querySelector('#rel-new-node-title').value.trim();
      const newType = modalRoot.querySelector('#rel-new-node-type').value;
      if (!newTitle) {
        onToast('请输入要新建的节点名称');
        return;
      }
      draftRelations.push({
        type,
        targetId: null,
        newTargetTitle: newTitle,
        newTargetType: newType,
        note,
      });
      modalRoot.querySelector('#rel-new-node-title').value = '';
      relTargetSelect.value = '';
      relNewBox.classList.add('hidden');
    } else {
      draftRelations.push({ type, targetId: targetVal, note });
      relTargetSelect.value = '';
    }
    modalRoot.querySelector('#rel-add-note').value = '';
    renderRelList();
  });

  modalRoot.querySelector('#editor-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = modalRoot.querySelector('#f-title').value.trim();
    if (!title) return;

    const tags = modalRoot
      .querySelector('#f-tags')
      .value.split(/[,，、;；]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      id: isEdit ? editingNode.id : undefined,
      type: selectedType,
      title,
      shortTitle: modalRoot.querySelector('#f-short').value.trim(),
      authors: modalRoot.querySelector('#f-authors').value.trim(),
      year: Number(modalRoot.querySelector('#f-year').value) || new Date().getFullYear(),
      venue: modalRoot.querySelector('#f-venue').value.trim(),
      doi: modalRoot.querySelector('#f-doi').value.trim(),
      url: modalRoot.querySelector('#f-url').value.trim(),
      status: modalRoot.querySelector('#f-status').value,
      keystone: modalRoot.querySelector('#f-keystone').checked,
      tags,
      summary: modalRoot.querySelector('#f-summary').value.trim(),
      equations: parseEqLines(eqInput.value),
      notes: modalRoot.querySelector('#f-notes').value.trim(),
      images: draft.images || [],
    };

    store.saveNode(payload, draftRelations);
    onToast(isEdit ? '已更新知识条目' : '已创建条目并接入星图');
    close();
  });

  setTimeout(() => modalRoot.querySelector('#f-title')?.focus(), 40);
}
