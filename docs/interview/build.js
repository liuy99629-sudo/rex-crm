// Turns Rex-面试题解.md into a reading-friendly page (index.html) whose code references link to the code.
//   node docs/interview/build.js [md] [repo]
// A reference is an inline code span that names a repo file, e.g. `ai/app/agent.py:19-28` or `Contact.php:37`.
// Short names are resolved against `git ls-files`; an ambiguous one (crm.py, Dockerfile) takes the
// directory of the nearest unambiguous reference around it.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const mdFile = process.argv[2] || path.join(__dirname, 'Rex-面试题解.md');
const repo = path.resolve(process.argv[3] || path.join(__dirname, '..', '..'));
const GITHUB = 'https://github.com/liuy99629-sudo/rex-crm/blob/main/';
const md = fs.readFileSync(mdFile, 'utf8').replace(/\r\n/g, '\n');
const files = execSync('git ls-files', { cwd: repo, encoding: 'utf8' }).split('\n').filter(Boolean);

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const top = f => (f.includes('/') ? f.split('/')[0] : '.');

// ---- 1. Resolve every code span that names a file -------------------------------------------
const REF = /^((?:[\w.\[\]-]+\/)*(?:[\w.\[\]-]+\.(?:php|py|ts|tsx|ya?ml|json|md|template|toml|js|neon|txt|eml)|Dockerfile|\.mcp\.json))(?::(\d+)(?:-(\d+))?(?:,\d+(?:-\d+)?)*)?$/;

function candidates(name) {
  if (files.includes(name)) return [name];
  if (name === 'README.md') return ['README.md'];
  return files.filter(f => f.endsWith('/' + name) || (name.includes('_') && path.posix.basename(f).endsWith('_' + name)));
}

function codeSpans() {
  const spans = [];
  let fence = false;
  for (const line of md.split('\n')) {
    if (line.trim().startsWith('```')) { fence = !fence; continue; }
    if (fence) continue;
    for (const m of line.matchAll(/`([^`]+)`/g)) spans.push(m[1]);
  }
  return spans;
}

const spans = codeSpans();
const refs = spans.map(text => {
  const m = text.match(REF);
  if (!m) return null;
  const c = candidates(m[1]);
  return c.length ? { text, cands: c, line: m[2] ? +m[2] : 1, end: m[3] ? +m[3] : null } : null;
});
refs.forEach((r, i) => {
  if (!r) return;
  if (r.cands.length === 1) { r.file = r.cands[0]; return; }
  const tops = new Set(r.cands.map(top));
  for (let d = 1; d < refs.length && !r.file; d++) {
    for (const j of [i - d, i + d]) {
      const o = refs[j];
      if (o && o.cands.length === 1 && tops.has(top(o.cands[0]))) { r.file = r.cands.find(c => top(c) === top(o.cands[0])); break; }
    }
  }
  r.file ??= r.cands[0];
});

// ---- 2. Inline markdown ----------------------------------------------------------------------
let spanIndex = 0;
const BADGE = { '已实现': 'done', '仓库中未实现': 'todo', '需要测量': 'measure' };

function refLink(r) {
  const anchor = r.end ? `#L${r.line}-L${r.end}` : r.line > 1 ? `#L${r.line}` : '';
  const where = r.end ? `${r.line}-${r.end}` : `${r.line}`;
  return `<a class="ref" href="${GITHUB}${r.file}${anchor}" target="_blank" rel="noopener" data-path="${esc(r.file)}" data-line="${r.line}" title="${esc(r.file)}:${where}">${esc(r.text)}</a>`;
}

function inline(text) {
  const held = [];
  let s = text.replace(/`([^`]+)`/g, (_, code) => {
    const r = refs[spanIndex++];
    held.push(r && r.file ? refLink(r) : `<code>${esc(code)}</code>`);
    return `\u0000${held.length - 1}\u0000`;
  });
  s = esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/【([^】]+)】/g, (_, t) => `<span class="badge ${BADGE[t] || 'note'}">${t}</span>`);
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => held[+n]);
}

// ---- 3. Block markdown -----------------------------------------------------------------------
const indentOf = l => l.match(/^ */)[0].length;
const ITEM = /^( *)([-*]|\d+\.) (.*)$/;
const isBlockStart = l => { const t = l.trim(); return /^(#{1,6} |```|>|\||---+$)/.test(t) || ITEM.test(l); };

const PARTS = [
  [/^代码流程/, 'flow'], [/^中文讲解/, 'zh'], [/^English answer/, 'en'],
  [/^面试官可能的追问/, 'follow'], [/^缺口和改进/, 'gap'], [/^先澄清/, 'clarify'],
];

function table(rows) {
  const cells = r => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  const head = cells(rows[0]);
  const body = rows.slice(2).map(cells);
  return `<div class="table-wrap"><table><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${body
    .map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;
}

function list(lines, i, depth) {
  const base = indentOf(lines[i]);
  const ordered = /\d/.test(lines[i].match(ITEM)[2]);
  const start = ordered ? parseInt(lines[i].match(ITEM)[2], 10) : 1;
  const items = [];
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && indentOf(lines[j]) >= base && ITEM.test(lines[j]) && indentOf(lines[j]) === base) { i = j; continue; }
      break;
    }
    const m = line.match(ITEM);
    if (!m || indentOf(line) !== base || /\d/.test(m[2]) !== ordered) break;
    const col = base + m[2].length + 1;
    const children = [];
    i++;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) {
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j < lines.length && indentOf(lines[j]) > base) { children.push(''); i++; continue; }
        break;
      }
      if (indentOf(l) <= base) break;
      children.push(l.slice(Math.min(indentOf(l), col)));
      i++;
    }
    items.push({ text: m[3], children });
  }

  // Top-level items labelled **代码流程** / **English answer** / ... become the parts of a question card.
  const label = it => it.text.match(/^\*\*([^*]+)\*\*[：:]?\s*(.*)$/);
  if (depth === 0 && !ordered && items.every(label)) {
    const html = items
      .map(it => {
        const [, name, rest] = label(it);
        const kind = (PARTS.find(([re]) => re.test(name)) || [null, 'other'])[1];
        const copy = kind === 'en' ? '<button class="copy" type="button">复制</button>' : '';
        return `<div class="part ${kind}"><div class="part-label">${inline(name)}${copy}</div><div class="part-body">${
          rest ? `<p>${inline(rest)}</p>` : ''
        }${blocks(it.children, depth + 1)}</div></div>`;
      })
      .join('');
    return { html, next: i };
  }
  const tag = ordered ? 'ol' : 'ul';
  const html = `<${tag}${ordered && start !== 1 ? ` start="${start}"` : ''}>${items
    .map(it => `<li>${inline(it.text)}${it.children.length ? blocks(it.children, depth + 1) : ''}</li>`)
    .join('')}</${tag}>`;
  return { html, next: i };
}

function blocks(lines, depth = 0) {
  let out = '';
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { i++; continue; }
    if (t.startsWith('```')) {
      const buf = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith('```'); i++) buf.push(lines[i]);
      i++;
      const min = Math.min(...buf.filter(l => l.trim()).map(indentOf));
      out += `<pre class="code"><code>${esc(buf.map(l => l.slice(min)).join('\n'))}</code></pre>`;
      continue;
    }
    if (/^#{1,6} /.test(t)) { const n = t.match(/^#+/)[0].length; out += `<h${n + 1}>${inline(t.slice(n + 1))}</h${n + 1}>`; i++; continue; }
    if (/^---+$/.test(t)) { out += '<hr>'; i++; continue; }
    if (t.startsWith('>')) {
      const buf = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) buf.push(lines[i++].trim().replace(/^> ?/, ''));
      out += `<blockquote>${blocks(buf, depth + 1)}</blockquote>`;
      continue;
    }
    if (t.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++]);
      out += table(rows);
      continue;
    }
    if (ITEM.test(line)) { const r = list(lines, i, depth); out += r.html; i = r.next; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) buf.push(lines[i++].trim());
    if (!buf.length) { out += `<p>${inline(t)}</p>`; i++; continue; }
    out += `<p>${inline(buf.join(' '))}</p>`;
  }
  return out;
}

// ---- 4. Split into sections by heading -------------------------------------------------------
const chunks = [];
let fence = false;
for (const line of md.split('\n')) {
  if (line.trim().startsWith('```')) fence = !fence;
  const h = !fence && line.match(/^(#{1,3}) (.*)$/);
  if (h) chunks.push({ level: h[1].length, title: h[2], lines: [] });
  else if (chunks.length) chunks[chunks.length - 1].lines.push(line);
}

const title = chunks.shift();
const intro = blocks(title.lines.filter(l => l.trim() !== '---'));
const toc = [];
let body = '';
let n = 0;
for (const c of chunks) {
  const content = c.lines.filter((l, k, a) => !(l.trim() === '---' && k >= a.length - 3));
  const hasBody = content.some(l => l.trim() && l.trim() !== '---');
  const num = c.title.match(/^(\d+)\./);
  const id = num ? `q${num[1]}` : `s${++n}`;
  const short = c.title.replace(/^\d+\.\s*/, '');
  if (c.level === 1) {
    toc.push({ part: c.title, items: [] });
    body += `<h2 class="part-title" id="${id}-part">${inline(c.title)}</h2>`;
    if (hasBody) {
      toc[toc.length - 1].items.push({ id, num: '', label: c.title });
      body += `<section class="card" id="${id}"><div class="card-body">${blocks(content)}</div></section>`;
    }
    continue;
  }
  if (!toc.length) toc.push({ part: '开始', items: [] });
  toc[toc.length - 1].items.push({ id, num: num ? num[1] : '', label: short });
  body += `<section class="card" id="${id}"><h3>${num ? `<span class="qnum">${num[1]}</span>` : ''}${inline(short)}</h3><div class="card-body">${blocks(content)}</div></section>`;
}

if (spanIndex !== spans.length) throw new Error(`span count mismatch: rendered ${spanIndex}, scanned ${spans.length}`);

const tocHtml = toc
  .map(p => `<div class="toc-part"><div class="toc-part-title">${esc(p.part)}</div>${p.items
    .map(it => `<a class="toc-item" href="#${it.id}" data-id="${it.id}">${it.num ? `<span class="toc-num">${it.num}</span>` : ''}<span>${esc(it.label.replace(/\*\*/g, ''))}</span></a>`)
    .join('')}</div>`)
  .join('');

const template = fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8');
const page = template
  .replace('{{TITLE}}', esc(title.title))
  .replace('{{INTRO}}', intro)
  .replace('{{TOC}}', tocHtml)
  .replace('{{BODY}}', body);
fs.writeFileSync(path.join(__dirname, 'index.html'), page);

const linked = refs.filter(r => r && r.file);
const ambiguous = refs.filter(r => r && r.cands.length > 1);
console.log(`code spans ${spans.length}, linked ${linked.length}`);
for (const r of ambiguous) console.log(`  ambiguous ${r.text} -> ${r.file}  (of ${r.cands.join(', ')})`);
const missed = spans.filter((s, i) => !refs[i] && /\.(php|py|tsx?|ya?ml|json|md)(:\d|$)/.test(s));
if (missed.length) console.log('  not linked:', [...new Set(missed)].join(' | '));
