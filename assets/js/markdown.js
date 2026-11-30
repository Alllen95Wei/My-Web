/**
 * Zero-dependency Markdown parser for the portfolio static engine.
 * Supports headings (TOC extraction), fenced code blocks, GFM tables,
 * ordered/unordered lists, GitHub-style callouts, blockquotes, and inline styles.
 */

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

function sanitizeUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:')
  ) {
    return trimmed;
  }
  // Allow relative filenames without scheme (e.g., "cover.svg")
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return '';
}

function stripInlineMarkdown(text) {
  return text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/(\*\*|~~|\*)([^*~]+)\1/g, '$2')
    .trim();
}

function makeSlugger() {
  const seen = new Map();
  return (text) => {
    const base = stripInlineMarkdown(text)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .replace(/\s+/g, '-') || 'section';
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };
}

function applyBasicFormatting(escapedText) {
  return escapedText
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>')
    .replace(/\*([^*]+?)\*/g, '<em>$1</em>');
}

export function renderInline(rawText) {
  const tokens = [];
  const stash = (html) => {
    const key = `\u0000TOK${tokens.length}\u0000`;
    tokens.push(html);
    return key;
  };

  // 1. Protect inline code spans first
  let work = String(rawText).replace(/`([^`]+)`/g, (_, code) =>
    stash(`<code>${escapeHtml(code)}</code>`)
  );

  // 2. Protect images ![alt](url)
  work = work.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
    const safeUrl = sanitizeUrl(url);
    if (!safeUrl) return escapeHtml(alt);
    return stash(
      `<img class="md-img" src="${escapeHtml(safeUrl)}" alt="${escapeHtml(alt)}" loading="lazy">`
    );
  });

  // 3. Protect links [label](url)
  work = work.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const safeUrl = sanitizeUrl(url);
    const formattedLabel = applyBasicFormatting(escapeHtml(label));
    if (!safeUrl) return formattedLabel;
    const isExternal = /^https?:\/\//i.test(safeUrl);
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return stash(`<a href="${escapeHtml(safeUrl)}"${attrs}>${formattedLabel}</a>`);
  });

  // 4. Escape remaining HTML and format bold/strike/italic
  work = applyBasicFormatting(escapeHtml(work));

  // 5. Restore stashed inline tokens
  return work.replace(/\u0000TOK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)]);
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);
}

function parseAlignments(sepLine) {
  return splitTableRow(sepLine).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    return 'left';
  });
}

function isBlockStarter(line) {
  return (
    /^\s*```/.test(line) ||
    /^#{1,6}\s+/.test(line) ||
    /^\s*(?:---|\*\*\*|___)\s*$/.test(line) ||
    /^>\s?/.test(line) ||
    /^\s*[-*+]\s+/.test(line) ||
    /^\s*\d+\.\s+/.test(line)
  );
}

function renderBlocks(lines, { slugger, toc, collectToc }) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^\s*```(\S*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || 'text';
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      out.push(
        `<div class="code-block">` +
          `<div class="code-header">` +
            `<span class="code-lang">${escapeHtml(lang)}</span>` +
            `<button type="button" class="copy-code-btn" data-copy-code>複製</button>` +
          `</div>` +
          `<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>` +
        `</div>`
      );
      continue;
    }

    // Horizontal rule
    if (/^\s*(?:---|\*\*\*|___)\s*$/.test(line)) {
      out.push('<hr>');
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawHeading = headingMatch[2];
      const id = slugger(rawHeading);
      if (collectToc && (level === 2 || level === 3)) {
        toc.push({ id, text: stripInlineMarkdown(rawHeading), level });
      }
      out.push(`<h${level} id="${escapeHtml(id)}">${renderInline(rawHeading)}</h${level}>`);
      i += 1;
      continue;
    }

    // Blockquote or GitHub-style Callout
    if (/^>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      const calloutMatch = quoteLines[0].match(/^\[!(NOTE|TIP|IMPORTANT|WARNING)\]\s*(.*)$/i);
      if (calloutMatch) {
        const kind = calloutMatch[1].toUpperCase();
        const rest = calloutMatch[2] ? [calloutMatch[2], ...quoteLines.slice(1)] : quoteLines.slice(1);
        const bodyHtml = renderBlocks(rest, { slugger, toc, collectToc: false });
        out.push(
          `<aside class="callout callout-${kind.toLowerCase()}">` +
            `<div class="callout-title">${kind}</div>` +
            `<div class="callout-body">${bodyHtml}</div>` +
          `</aside>`
        );
      } else {
        const bodyHtml = renderBlocks(quoteLines, { slugger, toc, collectToc: false });
        out.push(`<blockquote>${bodyHtml}</blockquote>`);
      }
      continue;
    }

    // GFM Pipe Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      const alignments = parseAlignments(lines[i + 1]);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|') && !isBlockStarter(lines[i])) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }

      const thead =
        '<thead><tr>' +
        headers
          .map((h, idx) => `<th style="text-align:${alignments[idx] || 'left'}">${renderInline(h)}</th>`)
          .join('') +
        '</tr></thead>';

      const tbody =
        '<tbody>' +
        rows
          .map(
            (row) =>
              '<tr>' +
              headers
                .map((_, idx) => {
                  const cell = row[idx] ?? '';
                  return `<td style="text-align:${alignments[idx] || 'left'}">${renderInline(cell)}</td>`;
                })
                .join('') +
              '</tr>'
          )
          .join('') +
        '</tbody>';

      out.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
        i += 1;
      }
      out.push(`<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      out.push(`<ol>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ol>`);
      continue;
    }

    // Paragraph
    const paraLines = [];
    while (i < lines.length && lines[i].trim() && !isBlockStarter(lines[i])) {
      if (lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
        break;
      }
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      out.push(`<p>${renderInline(paraLines.join(' '))}</p>`);
    }
  }

  return out.join('\n');
}

export function renderMarkdown(markdownText) {
  const normalized = String(markdownText || '').replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const toc = [];
  const slugger = makeSlugger();
  const html = renderBlocks(lines, { slugger, toc, collectToc: true });
  return { html, toc };
}
