// Serves the code map locally and lets its file links open the code in VS Code.
//   node docs/code-map/serve.js [port]      then open http://localhost:8765
//   GET /                                   the page
//   GET /open?path=ai/app/x.py&sym=name     -> code -g <repo>/ai/app/x.py:<line where name is defined>
// Only files inside this repo can be opened. Needs the `code` command on PATH.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const page = path.join(__dirname, 'index.html');
const repo = path.resolve(__dirname, '..', '..');
const port = Number(process.argv[2] || 8765);

// Finds the line for a symbol: its definition first, then a key/assignment/call, then any mention. Comment lines are skipped.
function lineOf(abs, sym) {
  if (!sym || !/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(sym)) return 1;
  const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
  const esc = sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const isComment = l => /^\s*(#|\/\/|\*|\/\*|""")/.test(l);
  const passes = [
    new RegExp(`\\b(def|class|function|interface|type|const|let|enum|trait)\\s+${esc}\\b`),
    new RegExp(`^\\s*(location|${esc})\\b.*[:=({]|\\b${esc}\\s*[:=(]`),
    new RegExp(`\\b${esc}\\b`),
  ];
  for (const re of passes) {
    const i = lines.findIndex(l => !isComment(l) && re.test(l));
    if (i >= 0) return i + 1;
  }
  return 1;
}

function openInCode(rel, sym) {
  const abs = path.resolve(repo, rel);
  if (!abs.startsWith(repo + path.sep) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) return null;
  const line = lineOf(abs, sym);
  // On Windows `code` is a .cmd shim, so it needs a shell; the path was checked above to be a real file inside the repo.
  spawn('code', ['-g', `"${abs}:${line}"`], { shell: true, detached: true, stdio: 'ignore' }).unref();
  return { file: rel, line };
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/open') {
    let result = null;
    try { result = openInCode(url.searchParams.get('path') || '', url.searchParams.get('sym') || ''); } catch { result = null; }
    res.writeHead(result ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result || { error: 'file not found in repo' }));
    return;
  }
  fs.readFile(page, (err, body) => {
    if (err) { res.writeHead(500); res.end(String(err)); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
  });
}).listen(port, '127.0.0.1', () => console.log(`code map: http://localhost:${port}  (repo ${repo})`));
