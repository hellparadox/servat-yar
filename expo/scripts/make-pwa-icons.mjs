// Renders the PWA / apple-touch icons: the gold wallet badge from AnimatedSplash on navy.
// Run from expo/: node scripts/make-pwa-icons.mjs
import { chromium } from '/usr/local/lib/node_modules/playwright/index.mjs';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD700"/><stop offset=".5" stop-color="#F0A030"/><stop offset="1" stop-color="#FFD700"/></linearGradient></defs>
<rect width="100" height="100" fill="#1a1a2e"/><circle cx="50" cy="50" r="33" fill="url(#g)"/>
<g transform="translate(30.8 30.8) scale(1.6)" fill="none" stroke="#1a1a2e" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></g></svg>`;

const browser = await chromium.launch();
for (const [name, size] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;width:${size}px;height:${size}px">${svg}</body>`);
  await page.screenshot({ path: `public/pwa/${name}.png` });
  await page.close();
}
await browser.close();
