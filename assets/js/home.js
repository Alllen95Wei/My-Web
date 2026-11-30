import { escapeHtml } from './markdown.js';
import {
  getStatusClass,
  loadProjects,
  loadSiteConfig,
  renderFooter,
  renderHeader,
  renderLoadError
} from './common.js';

function renderHero(site, projects) {
  const heroEl = document.getElementById('hero-section');
  if (!heroEl) return;

  const categories = new Set(projects.map((p) => p.category).filter(Boolean));
  const completedCount = projects.filter((p) => p.status === '已完成').length;
  const skillsHtml = (site.skills || [])
    .map((skill) => `<span class="skill-tag">${escapeHtml(skill)}</span>`)
    .join('');

  heroEl.innerHTML = `
    <div class="status-pill">
      <span class="status-dot-pulse" aria-hidden="true"></span>
      <span>${escapeHtml(site.statusText || 'Active Lab')}</span>
    </div>
    <h1 class="hero-title">${escapeHtml(site.name || 'My Portfolio')}</h1>
    <p class="hero-role">${escapeHtml(site.role || '')}</p>
    <p class="hero-bio">${escapeHtml(site.bio || '')}</p>
    <div class="hero-meta-row">
      <span class="hero-meta-item">PROJECTS <strong>${projects.length}</strong></span>
      <span class="hero-meta-item">COMPLETED <strong>${completedCount}</strong></span>
      <span class="hero-meta-item">DOMAINS <strong>${categories.size}</strong></span>
      <span class="hero-meta-item">SPEC <strong>AGENTS.md</strong></span>
    </div>
    <div class="skill-list" aria-label="技術與工具標籤">${skillsHtml}</div>
  `;
}

function renderCard(project) {
  const tagsHtml = (project.tags || [])
    .slice(0, 4)
    .map((tag) => `<span class="tag-chip">${escapeHtml(tag)}</span>`)
    .join('');

  const featuredHtml = project.featured
    ? '<span class="card-featured-badge">FEATURED</span>'
    : '';

  const href = `./project.html?slug=${encodeURIComponent(project.slug)}`;
  const statusClass = getStatusClass(project.status);

  return `
    <a href="${href}" class="project-card">
      <div class="card-cover-wrap">
        <img
          class="card-cover"
          src="${escapeHtml(project.cover)}"
          alt="${escapeHtml(project.title)} 封面圖"
          loading="lazy"
        >
        ${featuredHtml}
      </div>
      <div class="card-body">
        <div class="card-meta-top">
          <span>${escapeHtml(project.date)} · ${escapeHtml(project.category)}</span>
          <span class="status-badge ${statusClass}">${escapeHtml(project.status)}</span>
        </div>
        <h2 class="card-title">${escapeHtml(project.title)}</h2>
        <p class="card-summary">${escapeHtml(project.summary)}</p>
        <div class="card-footer">
          <div class="card-tags">${tagsHtml}</div>
          <span class="card-arrow" aria-hidden="true">-&gt;</span>
        </div>
      </div>
    </a>
  `;
}

function setupCatalog(projects) {
  const tabsEl = document.getElementById('filter-tabs');
  const searchEl = document.getElementById('search-input');
  const gridEl = document.getElementById('projects-grid');
  if (!tabsEl || !searchEl || !gridEl) return;

  const categories = ['全部', ...new Set(projects.map((p) => p.category).filter(Boolean))];
  let activeCategory = '全部';
  let keyword = '';

  function renderTabs() {
    tabsEl.innerHTML = categories
      .map((cat) => {
        const isActive = cat === activeCategory;
        return `<button type="button" class="filter-btn ${isActive ? 'is-active' : ''}" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
      })
      .join('');
  }

  function renderGrid() {
    const q = keyword.trim().toLowerCase();
    const filtered = projects.filter((p) => {
      const catMatch = activeCategory === '全部' || p.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      const haystack = [p.title, p.summary, p.category, ...(p.tags || [])]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    if (filtered.length === 0) {
      gridEl.innerHTML = `
        <div class="state-box" style="grid-column: 1 / -1;">
          <h2>找不到符合條件的作品</h2>
          <p>請嘗試切換分類或清除搜尋關鍵字。</p>
        </div>
      `;
      return;
    }

    gridEl.innerHTML = filtered.map(renderCard).join('');
  }

  tabsEl.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-category]');
    if (!btn) return;
    activeCategory = btn.dataset.category;
    renderTabs();
    renderGrid();
  });

  searchEl.addEventListener('input', (event) => {
    keyword = event.target.value;
    renderGrid();
  });

  renderTabs();
  renderGrid();
}

async function init() {
  const mainEl = document.getElementById('main-content');
  try {
    const [site, projects] = await Promise.all([loadSiteConfig(), loadProjects()]);
    document.title = `${site.siteTitle || 'Portfolio'} — ${site.name || ''}`;
    renderHeader(site, 'home');
    renderFooter(site);
    renderHero(site, projects);
    setupCatalog(projects);
  } catch (err) {
    renderLoadError(mainEl, err);
  }
}

init();
