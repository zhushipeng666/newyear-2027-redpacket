import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const ASSETS = path.join(ROOT, 'assets');
const DIST = path.join(ROOT, 'dist');
const DIST_ASSETS = path.join(DIST, 'assets');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST_ASSETS, { recursive: true });

// Copy WebP assets into dist/assets
if (fs.existsSync(ASSETS)) {
  for (const file of fs.readdirSync(ASSETS)) {
    if (file.endsWith('.webp') || file.endsWith('.png') || file.endsWith('.jpg')) {
      fs.copyFileSync(path.join(ASSETS, file), path.join(DIST_ASSETS, file));
    }
  }
}

let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8');

const jsOrder = ['config.js', 'audio.js', 'fx.js', 'acts-1-3.js', 'acts-4-5.js', 'main.js'];
const bundledJs = jsOrder
  .map((name) => {
    const content = fs.readFileSync(path.join(SRC, name), 'utf8');
    return `/* ===== ${name} ===== */\n${content}`;
  })
  .join('\n\n');

// Inline CSS
html = html.replace(
  /<link\s+rel="stylesheet"\s+href="\.\/styles\.css"\s*\/?>/i,
  `<style>\n${css}\n</style>`
);

// Replace separate script tags with single inline bundle (zero CORS issues even on file://)
const scriptBlockRegex =
  /<script\s+src="\.\/config\.js"><\/script>[\s\S]*?<script\s+src="\.\/main\.js"><\/script>/i;
if (!scriptBlockRegex.test(html)) {
  throw new Error('Could not find script tags block in src/index.html');
}
html = html.replace(scriptBlockRegex, () => `<script>\n${bundledJs}\n</script>`);

// Inline all WebP assets as explicit data:image/webp;base64 URIs so iOS Safari / WKWebView
// always decodes them cleanly even if the host serves .webp as application/octet-stream.
let inlinedCount = 0;
if (fs.existsSync(ASSETS)) {
  for (const file of fs.readdirSync(ASSETS)) {
    if (!file.endsWith('.webp')) continue;
    const data = fs.readFileSync(path.join(ASSETS, file)).toString('base64');
    const dataUri = `data:image/webp;base64,${data}`;
    const ref = `./assets/${file}`;
    if (html.includes(ref)) {
      html = html.split(ref).join(dataUri);
      inlinedCount += 1;
    }
  }
}

const leftoverRefs = html.match(/\.\/assets\/[^\s"'`)]+/g) || [];
if (leftoverRefs.length > 0) {
  throw new Error(`Un-inlined ./assets/ references remain: ${leftoverRefs.join(', ')}`);
}

fs.writeFileSync(path.join(DIST, 'index.html'), html, 'utf8');

const htmlSize = fs.statSync(path.join(DIST, 'index.html')).size;
let assetTotal = 0;
for (const f of fs.readdirSync(DIST_ASSETS)) {
  assetTotal += fs.statSync(path.join(DIST_ASSETS, f)).size;
}
console.log(`Built dist/index.html (${(htmlSize / 1024).toFixed(1)} KB, ${inlinedCount} WebPs inlined, 0 external ./assets/ refs) + ${fs.readdirSync(DIST_ASSETS).length} fallback assets (${(assetTotal / 1024).toFixed(1)} KB total)`);
