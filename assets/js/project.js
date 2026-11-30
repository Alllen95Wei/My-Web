import { escapeHtml, renderMarkdown } from './markdown.js';
import {
  getStatusClass,
  loadProjects,
  loadSiteConfig,
  renderFooter,
  renderHeader,
  renderLoadError
} from './common.js';

function renderNotFound(container) {
  container.innerHTML = `
    <div class="state-box">
      <h2>找不到此作品頁面</h2>
      <p>請確認網址中的 <code>slug</code> 參數是否正確，或回到首頁瀏覽其他作品。</p>
      <p><a href="./index.html" class="btn btn-primary" style="margin-top:12px;">回到作品總覽</a></p>
    </div>
  `;
}

function wireCopyButtons(root) {
  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-copy-code]');
    if (!btn) return;
    const codeEl = btn.closest('.code-block')?.querySelector('pre code');
    if (!codeEl) return;

    try {
      await navigator.clipboard.writeText(codeEl.textContent || '');
      const prev = btn.textContent;
      btn.textContent = '已複製';
      setTimeout(() => {
        btn.textContent = prev;
      }, 1600);
    } catch {
      btn.textContent = '複製失敗';
    }
  });
}

function wireTocScrollSpy(tocLinks) {
  if (!tocLinks.length || !('IntersectionObserver' in window)) return;

  const linkById = new Map();
  tocLinks.forEach((link) => {
    const id = link.getAttribute('href')?.slice(1);
    if (id) linkById.set(id, link);
  });

  const headings = [...linkById.keys()]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if (!headings.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          tocLinks.forEach((l) => l.classList.remove('is-active'));
          const active = linkById.get(entry.target.id);
          if (active) active.classList.add('is-active');
        }
      }
    },
    { rootMargin: '-88px 0px -68% 0px', threshold: 0.05 }
  );

  headings.forEach((h) => observer.observe(h));
}

function renderPager(projects, index) {
  const prev = index > 0 ? projects[index - 1] : null;
  const next = index < projects.length - 1 ? projects[index + 1] : null;
  if (!prev && !next) return '';

  return `
    <nav class="project-pager" aria-label="其他作品導覽">
      ${
        prev
          ? `<a class="pager-card" href="./project.html?slug=${encodeURIComponent(prev.slug)}">
               <span class="pager-label">&lt;- 上一篇作品</span>
               <span class="pager-title">${escapeHtml(prev.title)}</span>
             </a>`
          : '<div></div>'
      }
      ${
        next
          ? `<a class="pager-card" href="./project.html?slug=${encodeURIComponent(next.slug)}" style="text-align:right;">
               <span class="pager-label">下一篇作品 -&gt;</span>
               <span class="pager-title">${escapeHtml(next.title)}</span>
             </a>`
          : '<div></div>'
      }
    </nav>
  `;
}

async function init() {
  const rootEl = document.getElementById('project-root');
  try {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('slug');

    const [site, projects] = await Promise.all([loadSiteConfig(), loadProjects()]);
    renderHeader(site, 'project');
    renderFooter(site);

    if (!slug) {
      renderNotFound(rootEl);
      return;
    }

    const index = projects.findIndex((p) => p.slug === slug);
    if (index === -1) {
      renderNotFound(rootEl);
      return;
    }

    const project = projects[index];
    document.title = `${project.title} | ${site.siteTitle || 'Portfolio'}`;

    const mdRes = await fetch(project.markdown);
    if (!mdRes.ok) {
      throw new Error(`無法載入作品內文 ${project.markdown} (HTTP ${mdRes.status})`);
    }
    const mdText = await mdRes.text();
    const { html: proseHtml, toc } = renderMarkdown(mdText);

    const statusClass = getStatusClass(project.status);
    const tagsHtml = (project.tags || [])
      .map((tag) => `<span class="tag-chip">${escapeHtml(tag)}</span>`)
      .join('');

    const actionsHtml = [
      project.links?.demo
        ? `<a href="${escapeHtml(project.links.demo)}" class="btn btn-primary" target="_blank" rel="noopener noreferrer">線上展示</a>`
        : '',
      project.links?.repo
        ? `<a href="${escapeHtml(project.links.repo)}" class="btn" target="_blank" rel="noopener noreferrer">GitHub 原始碼</a>`
        : ''
    ]
      .filter(Boolean)
      .join('');

    const tocHtml = toc.length
      ? `
        <div class="sidebar-card">
          <h2 class="sidebar-title">頁面目錄</h2>
          <ul class="toc-list">
            ${toc
              .map(
                (item) => `
              <li>
                <a href="#${escapeHtml(item.id)}" class="toc-link ${item.level === 3 ? 'toc-h3' : ''}">
                  ${escapeHtml(item.text)}
                </a>
              </li>`
              )
              .join('')}
          </ul>
        </div>`
      : '';

    rootEl.innerHTML = `
      <a href="./index.html" class="breadcrumb">&lt;- 返回作品總覽</a>

      <header class="project-header">
        <div class="project-meta-badges">
          <span class="category-pill">${escapeHtml(project.category)}</span>
          <span class="status-badge ${statusClass}">${escapeHtml(project.status)}</span>
          <span>${escapeHtml(project.date)}</span>
        </div>
        <h1 class="project-title">${escapeHtml(project.title)}</h1>
        <p class="project-summary">${escapeHtml(project.summary)}</p>
        ${actionsHtml ? `<div class="project-actions">${actionsHtml}</div>` : ''}
        <div class="project-hero-cover">
          <img src="${escapeHtml(project.cover)}" alt="${escapeHtml(project.title)} 封面圖">
        </div>
      </header>

      <div class="detail-layout">
        <article class="prose" id="prose-article">
          ${proseHtml}
        </article>

        <aside class="detail-sidebar" aria-label="作品資訊與目錄">
          <div class="sidebar-card">
            <h2 class="sidebar-title">作品規格</h2>
            <div class="meta-kv">
              <div class="meta-kv-row">
                <span class="meta-kv-label">SLUG</span>
                <span class="mono">${escapeHtml(project.slug)}</span>
              </div>
              <div class="meta-kv-row">
                <span class="meta-kv-label">DATE</span>
                <span class="mono">${escapeHtml(project.date)}</span>
              </div>
              <div class="meta-kv-row">
                <span class="meta-kv-label">STATUS</span>
                <span>${escapeHtml(project.status)}</span>
              </div>
            </div>
            <div class="card-tags" style="margin-top:14px;">${tagsHtml}</div>
          </div>
          ${tocHtml}
        </aside>
      </div>

      ${renderPager(projects, index)}
    `;

    wireCopyButtons(rootEl);
    wireTocScrollSpy([...rootEl.querySelectorAll('.toc-link')]);
  } catch (err) {
    renderLoadError(rootEl, err);
  }
}

init();
