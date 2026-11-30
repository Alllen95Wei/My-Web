import { escapeHtml } from './markdown.js';

export async function loadSiteConfig() {
  const res = await fetch('./data/site.json');
  if (!res.ok) {
    throw new Error(`無法載入網站設定 (HTTP ${res.status})`);
  }
  return res.json();
}

export async function loadProjects() {
  const res = await fetch('./data/projects.json');
  if (!res.ok) {
    throw new Error(`無法載入作品清單 (HTTP ${res.status})`);
  }
  return res.json();
}

export function getStatusClass(status) {
  switch (status) {
    case '已完成':
      return 'status-done';
    case '進行中':
      return 'status-progress';
    case '實驗原型':
      return 'status-proto';
    default:
      return 'status-proto';
  }
}

export function renderHeader(site, activePage = 'home') {
  const headerEl = document.getElementById('site-header');
  if (!headerEl) return;

  const githubUrl = site?.links?.github;
  const emailUrl = site?.links?.email;

  headerEl.innerHTML = `
    <div class="container header-inner">
      <a href="./index.html" class="brand" aria-label="回到首頁">
        <span class="brand-prefix">${escapeHtml(site?.logoPrefix || '//')}</span>
        <span>${escapeHtml(site?.siteTitle || 'Portfolio')}</span>
      </a>
      <nav class="nav-links" aria-label="主導覽列">
        <a href="./index.html" class="nav-link ${activePage === 'home' ? 'is-active' : ''}">作品總覽</a>
        ${
          githubUrl
            ? `<a href="${escapeHtml(githubUrl)}" class="nav-link" target="_blank" rel="noopener noreferrer">GitHub</a>`
            : ''
        }
        ${
          emailUrl
            ? `<a href="${escapeHtml(emailUrl)}" class="nav-link nav-link-accent">Contact</a>`
            : ''
        }
      </nav>
    </div>
  `;
}

export function renderFooter(site) {
  const footerEl = document.getElementById('site-footer');
  if (!footerEl) return;

  const year = new Date().getFullYear();
  footerEl.innerHTML = `
    <div class="container footer-inner">
      <span class="mono">&copy; ${year} ${escapeHtml(site?.name || 'Portfolio')}</span>
      <span>${escapeHtml(site?.footerNote || 'Built with AGENTS.md & Markdown')}</span>
    </div>
  `;
}

export function renderLoadError(container, err) {
  if (!container) return;
  const isFileProtocol = window.location.protocol === 'file:';

  if (isFileProtocol) {
    container.innerHTML = `
      <div class="state-box">
        <h2>請透過本機伺服器開啟預覽</h2>
        <p>瀏覽器基於安全限制會阻擋直接以 <code>file://</code> 協議讀取 <code>JSON</code> 與 <code>Markdown</code> 檔案（部署至 GitHub Pages 後可正常直接瀏覽）。</p>
        <p>請在專案根目錄執行以下指令啟動本地預覽伺服器：</p>
        <pre>python -m http.server 8000</pre>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="state-box">
      <h2>資料載入失敗</h2>
      <p>${escapeHtml(err?.message || '發生未知錯誤，請檢查路徑與資料格式。')}</p>
      <p><a href="./index.html" class="btn btn-primary" style="margin-top:12px;">返回首頁</a></p>
    </div>
  `;
}
