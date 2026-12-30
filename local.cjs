const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
function launch(url) {
  const opener={darwin:'open',win32:'explorer.exe'}[process.platform];
  if(opener && process.argv.includes('--open'))require('node:child_process').execFile(opener,[url]);
}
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
  launch(url);
}).on('error',err=>{
  if(err.code!=='EADDRINUSE') throw err;
  // A second double-click should reopen this copy, never a different local service.
  const url='http://127.0.0.1:18773/';
  const occupied=()=>console.error('18773 端口已被占用。请先关闭占用该端口的服务。');
  http.get(url,res=>{
    let body='';
    res.setEncoding('utf8');
    res.on('data',part=>{body+=part;if(body.length>100000)res.destroy();});
    res.on('end',()=>{
      if(body===fs.readFileSync(path.join(__dirname,'index.html'),'utf8')){
        console.log('Piggy Kingdom   '+url);
        launch(url);
      }else occupied();
    });
  }).on('error',occupied);
});
