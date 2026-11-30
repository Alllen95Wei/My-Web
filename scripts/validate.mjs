import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}$/;
const ALLOWED_STATUSES = new Set(['已完成', '進行中', '實驗原型']);

const errors = [];

function addError(msg) {
  errors.push(msg);
}

function readJson(relPath) {
  const fullPath = path.join(ROOT, relPath);
  if (!fs.existsSync(fullPath)) {
    addError(`找不到必要檔案: ${relPath}`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  } catch (err) {
    addError(`JSON 格式錯誤 (${relPath}): ${err.message}`);
    return null;
  }
}

function validateSiteConfig() {
  const site = readJson('data/site.json');
  if (!site || typeof site !== 'object' || Array.isArray(site)) {
    addError('data/site.json 必須為 JSON 物件。');
    return;
  }
  for (const field of ['siteTitle', 'name', 'role', 'bio']) {
    if (typeof site[field] !== 'string' || !site[field].trim()) {
      addError(`data/site.json 缺少必要非空字串欄位: ${field}`);
    }
  }
  if (!Array.isArray(site.skills)) {
    addError('data/site.json 的 skills 必須為陣列。');
  }
}

function validateProjects() {
  const projects = readJson('data/projects.json');
  if (!Array.isArray(projects)) {
    addError('data/projects.json 必須為 JSON 陣列。');
    return 0;
  }

  const seenSlugs = new Set();

  projects.forEach((proj, idx) => {
    const label = proj?.slug ? `[${proj.slug}]` : `[index ${idx}]`;

    if (!proj || typeof proj !== 'object') {
      addError(`${label} 項目必須為物件。`);
      return;
    }

    for (const field of ['slug', 'title', 'summary', 'date', 'category', 'status', 'cover', 'markdown']) {
      if (typeof proj[field] !== 'string' || !proj[field].trim()) {
        addError(`${label} 缺少必要非空字串欄位: ${field}`);
      }
    }

    if (typeof proj.slug === 'string') {
      if (!SLUG_RE.test(proj.slug)) {
        addError(`${label} slug 不符合 kebab-case 規範 (^[a-z0-9]+(?:-[a-z0-9]+)*$)`);
      }
      if (seenSlugs.has(proj.slug)) {
        addError(`${label} slug 重複: ${proj.slug}`);
      }
      seenSlugs.add(proj.slug);
    }

    if (typeof proj.date === 'string' && !DATE_RE.test(proj.date)) {
      addError(`${label} date 格式須為 YYYY-MM，實際為: ${proj.date}`);
    }

    if (typeof proj.status === 'string' && !ALLOWED_STATUSES.has(proj.status)) {
      addError(`${label} status 僅允許「已完成」、「進行中」或「實驗原型」，實際為: ${proj.status}`);
    }

    if (!Array.isArray(proj.tags) || proj.tags.length === 0) {
      addError(`${label} tags 必須為非空陣列。`);
    }

    for (const pathField of ['cover', 'markdown']) {
      const val = proj[pathField];
      if (typeof val === 'string' && val.trim()) {
        if (!val.startsWith('./')) {
          addError(`${label} ${pathField} 必須使用以 "./" 開頭的相對路徑，實際為: ${val}`);
        } else {
          const resolved = path.resolve(ROOT, val);
          if (!fs.existsSync(resolved)) {
            addError(`${label} ${pathField} 指向的檔案不存在: ${val}`);
          }
        }
      }
    }

    if (typeof proj.markdown === 'string' && proj.markdown.startsWith('./')) {
      const mdPath = path.resolve(ROOT, proj.markdown);
      if (fs.existsSync(mdPath)) {
        const mdText = fs.readFileSync(mdPath, 'utf8');
        if (!mdText.trim()) {
          addError(`${label} Markdown 檔案內容不可為空: ${proj.markdown}`);
        }
        if (/!\[[^\]]*\]\(\//.test(mdText)) {
          addError(`${label} Markdown 內圖片不可使用 "/" 開頭的根路徑，請改用 "./" 相對路徑`);
        }
      }
    }
  });

  return projects.length;
}

validateSiteConfig();
const projectCount = validateProjects();

if (errors.length > 0) {
  console.error(`驗證失敗，共發現 ${errors.length} 項問題：`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`驗證通過！共檢查 ${projectCount} 筆作品資料，格式與相對路徑皆符合 AGENTS.md 規範。`);
