const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite ships its web worker as WebAssembly, which Metro must treat as an asset.
config.resolver.assetExts.push('wasm');

// expo-sqlite's synchronous web API needs SharedArrayBuffer, which browsers only
// expose to cross-origin isolated pages.
config.server.enhanceMiddleware = middleware => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return middleware(req, res, next);
  };
};

module.exports = config;
