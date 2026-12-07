/**
 * Personal Academic Homepage Engine — Editable Profile & Publications
 */
(function () {
  const THEME_KEY = 'cqed_suite_theme';
  const PROFILE_KEY = 'nexus_academic_profile_v1';

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function applyTheme(t) {
    const valid = ['observatory', 'ivory', 'celadon'].includes(t) ? t : 'observatory';
    document.documentElement.setAttribute('data-theme', valid);
    try { localStorage.setItem(THEME_KEY, valid); } catch (e) {}
    document.querySelectorAll('.theme-btn').forEach((b) => b.classList.toggle('active', b.dataset.themeVal === valid));
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) return Object.assign({}, window.ACADEMIC_PROFILE_DEFAULT, JSON.parse(raw));
    } catch (e) {}
    return JSON.parse(JSON.stringify(window.ACADEMIC_PROFILE_DEFAULT || {}));
  }

  let profile = loadProfile();

  function saveProfile() {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) {}
  }

  function renderTex(tex) {
    if (window.katex) {
      try { return window.katex.renderToString(tex, { displayMode: false, throwOnError: false }); } catch (e) {}
    }
    return `<code>${escapeHtml(tex)}</code>`;
  }

  function renderPage() {
    document.getElementById('prof-name-zh').textContent = profile.nameZh;
    document.getElementById('prof-name-en').textContent = profile.nameEn;
    document.getElementById('prof-role').textContent = profile.role;
    document.getElementById('prof-affil').textContent = [profile.affiliation, profile.location].filter(Boolean).join(' · ');
    document.getElementById('prof-bio').textContent = profile.bio;

    const emptyHint = (t) => `<div style="font-size:12.5px;color:var(--text-muted);padding:8px 0">${t}</div>`;
    document.getElementById('prof-links').innerHTML = [
      profile.email ? `<a class="btn" href="mailto:${escapeHtml(profile.email)}">✉ ${escapeHtml(profile.email)}</a>` : '',
      profile.scholar ? `<a class="btn" href="${escapeHtml(profile.scholar)}" target="_blank" rel="noopener noreferrer">🎓 Google Scholar ↗</a>` : '',
      profile.github ? `<a class="btn" href="${escapeHtml(profile.github)}" target="_blank" rel="noopener noreferrer">🐙 GitHub ↗</a>` : '',
      profile.orcid ? `<a class="btn" href="${escapeHtml(profile.orcid)}" target="_blank" rel="noopener noreferrer">🆔 ORCID ↗</a>` : ''
    ].join('');

    // Research Pillars
    document.getElementById('pillars-grid').innerHTML = (profile.pillars || []).map((p, idx) => `
      <article class="research-card">
        <span style="font-family:var(--font-mono);font-size:11px;color:var(--accent-cyan)">DIRECTION 0${idx + 1}</span>
        <h3 style="font-family:var(--font-serif);font-size:18px;margin:0">${escapeHtml(p.title)}</h3>
        <div style="font-size:11.5px;color:var(--text-muted)">${escapeHtml(p.en)}</div>
        <div class="formula-box">${renderTex(p.formula)}</div>
        <p style="margin:0;font-size:13px;color:var(--text-secondary)">${escapeHtml(p.desc)}</p>
      </article>
    `).join('') || emptyHint('研究方向还没填写。');

    // Publications
    document.getElementById('pubs-list').innerHTML = (profile.publications || []).map((pub) => `
      <div class="pub-item">
        <div>
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:4px">
            <span style="font-family:var(--font-mono);font-size:11px;color:var(--accent-amber);background:var(--bg-subtle);padding:2px 8px;border-radius:999px">${escapeHtml(pub.year)} · ${escapeHtml(pub.tag || 'Paper')}</span>
            <span style="font-size:12px;color:var(--accent-cyan);font-weight:600">${escapeHtml(pub.venue)}</span>
          </div>
          <h4 style="font-family:var(--font-serif);font-size:17px;margin:0 0 4px">${escapeHtml(pub.title)}</h4>
          <div style="font-size:12.8px;color:var(--text-muted)">${escapeHtml(pub.authors)}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0">
          ${pub.link ? `<a class="btn" href="${escapeHtml(pub.link)}" target="_blank" rel="noopener noreferrer">链接 ↗</a>` : ''}
          <button class="btn" data-del-pub="${escapeHtml(pub.id)}" title="删除此条">✕</button>
        </div>
      </div>
    `).join('') || emptyHint('还没有论文条目。点右上角「＋ 新增代表作」添加。');

    document.querySelectorAll('[data-del-pub]').forEach((b) => {
      b.addEventListener('click', () => {
        profile.publications = profile.publications.filter((x) => x.id !== b.dataset.delPub);
        saveProfile();
        renderPage();
      });
    });

    // News & Timeline
    document.getElementById('news-list').innerHTML = (profile.news || []).map((n) => `
      <div style="padding:8px 0;border-bottom:1px dashed var(--border-subtle);font-size:13px">
        <strong style="font-family:var(--font-mono);color:var(--accent-cyan);margin-right:8px">${escapeHtml(n.date)}</strong>
        <span>${escapeHtml(n.text)}</span>
      </div>
    `).join('') || emptyHint('暂无。');

    document.getElementById('timeline-list').innerHTML = (profile.timeline || []).map((t) => `
      <div style="padding:9px 0;border-bottom:1px dashed var(--border-subtle)">
        <div style="font-family:var(--font-mono);font-size:11.5px;color:var(--accent-amber)">${escapeHtml(t.period)}</div>
        <strong style="font-size:14px;display:block">${escapeHtml(t.title)}</strong>
        <span style="font-size:12.5px;color:var(--text-muted)">${escapeHtml(t.org)}</span>
      </div>
    `).join('') || emptyHint('暂无。');
  }

  function exportProfileJs() {
    const code = `// Auto-exported Academic Profile — Replace research/academic/assets/profile-data.js\n(function () {\n  window.ACADEMIC_PROFILE_DEFAULT = ${JSON.stringify(profile, null, 2)};\n})();\n`;
    const blob = new Blob([code], { type: 'application/javascript;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'profile-data.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(localStorage.getItem(THEME_KEY) || 'observatory');
    document.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.themeVal)));

    renderPage();

    const backdrop = document.getElementById('modal-backdrop');
    const editModal = document.getElementById('edit-profile-modal');
    const pubModal = document.getElementById('add-pub-modal');
    const closeAll = () => { backdrop.classList.remove('open'); editModal.classList.remove('open'); pubModal.classList.remove('open'); };

    document.getElementById('open-edit-btn').addEventListener('click', () => {
      document.getElementById('ep-name-zh').value = profile.nameZh;
      document.getElementById('ep-name-en').value = profile.nameEn;
      document.getElementById('ep-role').value = profile.role;
      document.getElementById('ep-affil').value = profile.affiliation;
      document.getElementById('ep-loc').value = profile.location;
      document.getElementById('ep-email').value = profile.email;
      document.getElementById('ep-scholar').value = profile.scholar;
      document.getElementById('ep-github').value = profile.github;
      document.getElementById('ep-orcid').value = profile.orcid;
      document.getElementById('ep-bio').value = profile.bio;
      backdrop.classList.add('open');
      editModal.classList.add('open');
    });

    document.getElementById('edit-profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      profile.nameZh = document.getElementById('ep-name-zh').value.trim();
      profile.nameEn = document.getElementById('ep-name-en').value.trim();
      profile.role = document.getElementById('ep-role').value.trim();
      profile.affiliation = document.getElementById('ep-affil').value.trim();
      profile.location = document.getElementById('ep-loc').value.trim();
      profile.email = document.getElementById('ep-email').value.trim();
      profile.scholar = document.getElementById('ep-scholar').value.trim();
      profile.github = document.getElementById('ep-github').value.trim();
      profile.orcid = document.getElementById('ep-orcid').value.trim();
      profile.bio = document.getElementById('ep-bio').value.trim();
      saveProfile();
      renderPage();
      closeAll();
    });

    document.getElementById('open-pub-btn').addEventListener('click', () => {
      backdrop.classList.add('open');
      pubModal.classList.add('open');
    });

    document.getElementById('add-pub-form').addEventListener('submit', (e) => {
      e.preventDefault();
      profile.publications.unshift({
        id: 'pub-' + Date.now(),
        title: document.getElementById('ap-title').value.trim(),
        authors: document.getElementById('ap-authors').value.trim(),
        venue: document.getElementById('ap-venue').value.trim(),
        year: document.getElementById('ap-year').value.trim() || '2026',
        tag: document.getElementById('ap-tag').value.trim() || 'Cavity QED',
        link: document.getElementById('ap-link').value.trim()
      });
      e.target.reset();
      saveProfile();
      renderPage();
      closeAll();
    });

    document.getElementById('export-profile-btn').addEventListener('click', exportProfileJs);
    document.getElementById('print-cv-btn').addEventListener('click', () => window.print());
    backdrop.addEventListener('click', closeAll);
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeAll));
  });

  window.addEventListener('load', renderPage);
})();
