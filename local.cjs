const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.glb':'model/gltf-binary'};
http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(__dirname, '.' + (pathname === '/' ? '/index.html' : pathname));
  const type = types[path.extname(file)];
  if (!file.startsWith(__dirname + path.sep) || !type || !fs.existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', type);
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}).listen(18773, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:18773/';
  console.log('Piggy Kingdom   ' + url);
  if (process.argv.includes('--open') && process.platform === 'win32') {
    require('node:child_process').execFile('explorer.exe', [url]);
  }
});

