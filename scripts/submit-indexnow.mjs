import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

async function main() {
  const host = (process.env.SITE_URL || 'https://jichangtu.blog').replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const key = process.env.SITE_INDEXNOW_KEY || 'c8e4b91d3a7f46028e5d19a4f2c6b703';
  const keyLocation = `https://${host}/${key}.txt`;
  const sitemapPath = path.join(ROOT, '_site', 'sitemap.xml');

  const sitemap = await fs.readFile(sitemapPath, 'utf8');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

  if (urls.length === 0) {
    throw new Error('No URLs found in _site/sitemap.xml. Run `npm run build` first.');
  }

  const payload = {
    host,
    key,
    keyLocation,
    urlList: urls,
  };

  if (process.argv.includes('--dry-run')) {
    console.log(`IndexNow dry-run: ready to submit ${urls.length} URLs for host=${host}, keyLocation=${keyLocation}`);
    console.log('Sample URLs:', urls.slice(0, 8));
    return;
  }

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });

  const body = await res.text();
  if (!res.ok) {
    throw new Error(`IndexNow submission failed: HTTP ${res.status} ${body}`);
  }
  console.log(`IndexNow submitted ${urls.length} URLs successfully (HTTP ${res.status}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
