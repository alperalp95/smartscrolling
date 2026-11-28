// Kullanım: npm run brand:icons  (apps/mobile içinde)
const fs = require('node:fs');
const path = require('node:path');
const { encodePng, renderVariants } = require('./render-icons');

const outDir = path.join(__dirname, '..', '..', 'assets', 'images');
const files = {
  icon: 'icon.png',
  foreground: 'android-icon-foreground.png',
  background: 'android-icon-background.png',
  monochrome: 'android-icon-monochrome.png',
  splash: 'splash-icon.png',
  favicon: 'favicon.png',
};

const variants = renderVariants(1024);
for (const [key, name] of Object.entries(files)) {
  const { size, rgba } = variants[key];
  const png = encodePng(size, size, rgba);
  fs.writeFileSync(path.join(outDir, name), png);
  console.log(`${name} ${size}x${size} ${png.length} bayt`);
}
