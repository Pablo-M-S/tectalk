const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// O SQLite da web é um arquivo wasm.
config.resolver.assetExts.push('wasm');

// O SQLite da web precisa de SharedArrayBuffer, que o navegador só libera com estes cabeçalhos.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

module.exports = config;
