// Serve a pasta dist/ (npx expo export -p web) com os cabeçalhos que o SQLite da web exige.
// Também repassa /v1 e /health para a API, para o navegador falar só com este endereço (sem CORS).
// Uso: node scripts/serve-web.js [porta]   (API_TARGET muda o destino; padrão: a API do Render)
const http = require('node:http');
const fs = require('node:fs');
const https = require('node:https');
const path = require('node:path');

const target = new URL(process.env.API_TARGET || 'https://tectalk-api.onrender.com');

const root = path.resolve(__dirname, '..', 'dist');
const port = Number(process.argv[2] || 8080);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
};

function proxy(req, res) {
  console.log(`>> ${req.method} ${req.url}`);
  // O proxy do Cloud Shell barra o Authorization; o app manda o token em x-tectalk-auth e aqui ele volta ao normal.
  const headers = { ...req.headers, host: target.hostname };
  if (headers['x-tectalk-auth']) {
    headers.authorization = headers['x-tectalk-auth'];
    delete headers['x-tectalk-auth'];
  }
  const upstream = https.request(
    { host: target.hostname, port: target.port || 443, path: req.url, method: req.method, headers },
    (reply) => {
      console.log(`${req.method} ${req.url} -> ${reply.statusCode}`);
      res.writeHead(reply.statusCode || 502, reply.headers);
      reply.pipe(res);
    },
  );
  upstream.on('error', (error) => {
    console.log(`${req.method} ${req.url} -> ERRO ${error.message}`);
    if (!res.headersSent) res.writeHead(502);
    res.end('API indisponível');
  });
  req.pipe(upstream);
}

http
  .createServer((req, res) => {
    if (req.url && (req.url.startsWith('/v1/') || req.url === '/health')) return proxy(req, res);
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(root, path.normalize(url));
    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cross-Origin-Embedder-Policy': 'credentialless',
      'Cross-Origin-Opener-Policy': 'same-origin',
    });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, () => console.log(`TecTalk web em http://localhost:${port}`));
