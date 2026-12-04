// Serves the interview page locally; /open opens a repo file in VS Code at a line.
//   node docs/interview/serve.js [port] [repo]      then open http://localhost:8766
//   GET /open?path=ai/app/agent.py&line=19
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const port = Number(process.argv[2] || 8766);
const repo = path.resolve(process.argv[3] || path.join(__dirname, '..', '..'));
const page = path.join(__dirname, 'index.html');

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/open') {
    const rel = url.searchParams.get('path') || '';
    const line = Math.max(1, parseInt(url.searchParams.get('line') || '1', 10) || 1);
    const abs = path.resolve(repo, rel);
    const ok = abs.startsWith(repo + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile();
    if (ok) {
      // On Windows `code` is a .cmd shim, so it needs a shell; the path was checked above to be a real file in the repo.
      spawn('code', ['-g', `"${abs}:${line}"`], { shell: true, detached: true, stdio: 'ignore' }).unref();
    }
    res.writeHead(ok ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(ok ? { file: rel, line } : { error: 'file not found in repo' }));
    return;
  }
  fs.readFile(page, (err, body) => {
    if (err) { res.writeHead(500); res.end(String(err)); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
  });
}).listen(port, '127.0.0.1', () => console.log(`interview page: http://localhost:${port}  (repo ${repo})`));
