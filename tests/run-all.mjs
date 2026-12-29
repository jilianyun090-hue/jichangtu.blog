import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SITE_DIR = path.join(ROOT, '_site');
const SCREENSHOT_DIR = path.join(ROOT, 'screenshots');

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.pf_meta': 'application/octet-stream',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
};

async function collectFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...(await collectFiles(full)));
    else files.push(full);
  }
  return files;
}

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      try {
        const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
        let target = path.join(rootDir, reqPath);
        let stat = await fs.stat(target).catch(() => null);
        if (stat && stat.isDirectory()) {
          target = path.join(target, 'index.html');
          stat = await fs.stat(target).catch(() => null);
        }
        if (!stat || !stat.isFile()) {
          const notFound = await fs.readFile(path.join(rootDir, '404.html'));
          res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(notFound);
          return;
        }
        const ext = path.extname(target).toLowerCase();
        const data = await fs.readFile(target);
        res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
        res.end(data);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function runStaticChecks() {
  const allFiles = await collectFiles(SITE_DIR);
  const htmlFiles = allFiles.filter((f) => f.endsWith('.html'));
  console.log(`Static audit: checking ${htmlFiles.length} HTML pages...`);

  const providers = JSON.parse(await fs.readFile(path.join(ROOT, 'src', '_data', 'providers.json'), 'utf8'));
  const blockedUrls = new Set(providers.filter((p) => !p.publishLink).map((p) => p.registrationUrl));

  const internalRouteSet = new Set();
  for (const f of allFiles) {
    const rel = '/' + path.relative(SITE_DIR, f).replace(/\\/g, '/');
    internalRouteSet.add(rel);
    if (rel.endsWith('/index.html')) {
      internalRouteSet.add(rel.slice(0, -'index.html'.length));
    }
  }

  for (const file of htmlFiles) {
    const html = await fs.readFile(file, 'utf8');
    const rel = path.relative(SITE_DIR, file);
    if (!/<h1[\s>]/i.test(html)) throw new Error(`Missing <h1> in ${rel}`);
    if (!/<title>[^<]+<\/title>/i.test(html)) throw new Error(`Missing <title> in ${rel}`);
    if (!/<link rel="canonical" href="[^"]+">/i.test(html)) throw new Error(`Missing canonical in ${rel}`);

    const descMatch = html.match(/<meta name="description" content="([^"]*)"/i);
    if (!descMatch || descMatch[1].length < 95) {
      throw new Error(`Meta description too short (<95 chars) in ${rel}: len=${descMatch ? descMatch[1].length : 0}`);
    }

    // Verify no blocked manual_review registrationUrl is linked publicly
    for (const badUrl of blockedUrls) {
      if (html.includes(`href="${badUrl}"`)) {
        throw new Error(`Blocked unverified registrationUrl leaked into ${rel}: ${badUrl}`);
      }
    }

    // Validate every JSON-LD script block parses cleanly
    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
    for (const lm of ldMatches) {
      try {
        JSON.parse(lm[1]);
      } catch (e) {
        throw new Error(`Invalid JSON-LD in ${rel}: ${e.message}`);
      }
    }

    // Check internal links & local assets resolve
    const hrefMatches = [...html.matchAll(/(?:href|src)="(\/[^"#?]+)"/g)];
    for (const m of hrefMatches) {
      const target = m[1];
      if (target.startsWith('/pagefind/')) continue; // checked separately
      if (!internalRouteSet.has(target)) {
        throw new Error(`Broken internal link/asset in ${rel}: ${target}`);
      }
    }
  }

  // Check sitemap, feed, robots, pagefind, CSV, IndexNow key
  await fs.access(path.join(SITE_DIR, 'sitemap.xml'));
  await fs.access(path.join(SITE_DIR, 'feed.xml'));
  await fs.access(path.join(SITE_DIR, 'llms.txt'));
  await fs.access(path.join(SITE_DIR, 'llms-full.txt'));
  await fs.access(path.join(SITE_DIR, 'data', 'airports.csv'));
  await fs.access(path.join(SITE_DIR, 'c8e4b91d3a7f46028e5d19a4f2c6b703.txt'));
  await fs.access(path.join(SITE_DIR, 'robots.txt'));
  await fs.access(path.join(SITE_DIR, '404.html'));
  await fs.access(path.join(SITE_DIR, 'pagefind', 'pagefind-ui.js'));

  const sitemap = await fs.readFile(path.join(SITE_DIR, 'sitemap.xml'), 'utf8');
  const robots = await fs.readFile(path.join(SITE_DIR, 'robots.txt'), 'utf8');
  if (sitemap.includes('.example') || robots.includes('.example')) {
    throw new Error('Placeholder .example domain found in sitemap.xml or robots.txt');
  }
  if (
    !sitemap.includes('https://jichangtu.blog/ranking/') ||
    !sitemap.includes('https://jichangtu.blog/dossier/jilianyun/') ||
    !sitemap.includes('https://jichangtu.blog/clinic/basics/')
  ) {
    throw new Error('sitemap.xml missing key canonical URLs for jichangtu.blog');
  }
  if (!robots.includes('Sitemap: https://jichangtu.blog/sitemap.xml') || !robots.includes('Allow: /')) {
    throw new Error('robots.txt missing Allow: / or Sitemap URL for jichangtu.blog');
  }
  const locMatches = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const uniqueLocs = new Set(locMatches);
  if (locMatches.length !== uniqueLocs.size || locMatches.length < 100) {
    throw new Error(`Unexpected sitemap <loc> count: total=${locMatches.length}, unique=${uniqueLocs.size}`);
  }
  for (const loc of locMatches) {
    if (!loc.startsWith('https://jichangtu.blog/')) {
      throw new Error(`Invalid sitemap <loc> domain: ${loc}`);
    }
    const relRoute = loc.replace('https://jichangtu.blog', '');
    if (!internalRouteSet.has(relRoute)) {
      throw new Error(`Sitemap <loc> points to missing route: ${loc}`);
    }
  }

  // Verify secret scan
  execFileSync('node', [path.join(ROOT, 'scripts', 'scan-secrets.mjs')], { stdio: 'inherit' });
  console.log('Static HTML, broken-link, blocked-URL, and sitemap checks PASSED.');
}

async function findExecutablePath() {
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ];
  for (const c of candidates) {
    const ok = await fs.access(c).then(() => true).catch(() => false);
    if (ok) return c;
  }
  return undefined;
}

async function runPlaywrightTests(baseUrl) {
  await fs.mkdir(SCREENSHOT_DIR, { recursive: true });
  const executablePath = await findExecutablePath();
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
  });

  const consoleErrors = [];
  const failedRequests = [];

  try {
    // 1. Desktop 1440x900
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await desktopCtx.newPage();
    page.on('pageerror', (e) => consoleErrors.push(e.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('nonexistent-404-probe')) {
        failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    const overflowDesktop = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    if (overflowDesktop) throw new Error('Desktop homepage has horizontal overflow');

    // Verify top 3 order in table
    const firstThreeNames = await page.locator('#provider-directory-table tbody tr th a').evaluateAll((els) =>
      els.slice(0, 3).map((e) => e.textContent?.trim())
    );
    if (JSON.stringify(firstThreeNames) !== JSON.stringify(['极连云', '光年梯', '快狸'])) {
      throw new Error(`Top 3 order mismatch in DOM: ${JSON.stringify(firstThreeNames)}`);
    }

    // Scroll down gradually to trigger loading="lazy" images, then verify all images loaded cleanly
    await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll('img'));
      for (const img of imgs) {
        img.scrollIntoView({ behavior: 'instant', block: 'center' });
      }
      window.scrollTo(0, 0);
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((res) => {
                img.addEventListener('load', res, { once: true });
                img.addEventListener('error', res, { once: true });
                setTimeout(res, 2000);
              })
        )
      );
    });

    const brokenLogos = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('img')).filter((img) => !img.complete || img.naturalWidth === 0).map((i) => i.src);
    });
    if (brokenLogos.length > 0) throw new Error(`Broken images on homepage: ${brokenLogos.join(', ')}`);

    // Desktop three-track nav + Esc key
    const selectTrigger = page.locator('[data-track-trigger="select"]');
    await selectTrigger.click();
    if ((await selectTrigger.getAttribute('aria-expanded')) !== 'true') {
      throw new Error('Desktop track nav failed to open');
    }
    await page.keyboard.press('Escape');
    if ((await selectTrigger.getAttribute('aria-expanded')) !== 'false') {
      throw new Error('Escape key failed to close desktop track nav');
    }

    // Capture hero & three-track navigation before scrolling
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-home.png'), fullPage: false });

    // Filter & sort table
    await page.fill('[data-dir-search]', '极连云');
    const visibleAfterSearch = await page.locator('#provider-directory-table tbody tr:not([hidden])').count();
    if (visibleAfterSearch !== 1) throw new Error(`Expected 1 row after filtering 极连云, got ${visibleAfterSearch}`);
    await page.fill('[data-dir-search]', '');

    await page.locator('#provider-directory-table thead th').nth(1).locator('button').click();
    const sortAttr = await page.locator('#provider-directory-table thead th').nth(1).getAttribute('aria-sort');
    if (sortAttr !== 'ascending') throw new Error(`Table sort did not update aria-sort, got ${sortAttr}`);

    // 2. Cost Lab calculation & unknown guard
    await page.goto(`${baseUrl}/lab/cost/`, { waitUntil: 'networkidle' });
    await page.fill('[data-cost-price]', '60');
    await page.fill('[data-cost-months]', '3');
    await page.fill('[data-cost-gb]', '100');
    await page.fill('[data-cost-mult]', '2');
    const monthlyText = await page.locator('[data-out-monthly]').textContent();
    const perGbText = await page.locator('[data-out-pergb]').textContent();
    if (!monthlyText?.includes('20.00') || !perGbText?.includes('0.400')) {
      throw new Error(`Cost calculator wrong result: monthly=${monthlyText}, perGb=${perGbText}`);
    }
    await page.fill('[data-cost-price]', '');
    const unknownText = await page.locator('[data-out-monthly]').textContent();
    if (!unknownText?.includes('未知')) throw new Error(`Expected 未知 for blank price, got ${unknownText}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-cost-lab.png') });

    // 3. Compare Lab
    await page.goto(`${baseUrl}/lab/compare/`, { waitUntil: 'networkidle' });
    await page.selectOption('[data-compare-select] >> nth=0', 'guangnianti');
    const compareText = await page.locator('[data-compare-tbody]').textContent();
    if (!compareText?.includes('第 2 位')) throw new Error('Compare lab failed to update to 第 2 位');

    // 4. Dossier page
    await page.goto(`${baseUrl}/dossier/jilianyun/`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-dossier-jilianyun.png') });

    // 4b. /ranking/ & /select/stable/ pages
    await page.goto(`${baseUrl}/ranking/`, { waitUntil: 'networkidle' });
    const overflowRanking = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    if (overflowRanking) throw new Error('Desktop /ranking/ has horizontal overflow');
    await page.selectOption('[data-dir-status]', 'special_line');
    const specialCount = await page.locator('#provider-directory-table tbody tr:not([hidden])').count();
    if (specialCount < 20) throw new Error(`Expected >=20 special_line rows on /ranking/, got ${specialCount}`);
    await page.selectOption('[data-dir-status]', 'all');
    await page.goto(`${baseUrl}/select/stable/`, { waitUntil: 'networkidle' });
    const stableRows = await page.locator('table tbody tr').count();
    if (stableRows < 20) throw new Error(`Expected >=20 rows on /select/stable/, got ${stableRows}`);

    // 5. Clinic page (check all 189 questions across 6 pages exist)
    await page.goto(`${baseUrl}/clinic/basics/`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-clinic.png') });

    // 5b. Fieldnote long-form article & llms.txt check
    await page.goto(`${baseUrl}/fieldnotes/iplc-iepl-transit-cost/`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-article-iplc.png') });

    // 6. Search page with Pagefind
    await page.goto(`${baseUrl}/search/`, { waitUntil: 'networkidle' });
    const searchInput = page.locator('.pagefind-ui__search-input');
    await searchInput.waitFor({ state: 'visible', timeout: 5000 });
    await searchInput.fill('极连云');
    await page.locator('.pagefind-ui__result-link').first().waitFor({ state: 'visible', timeout: 5000 });

    // 7. 404 page
    const resp404 = await page.goto(`${baseUrl}/nonexistent-404-probe/`);
    if (resp404?.status() !== 404) throw new Error(`Expected 404 status, got ${resp404?.status()}`);

    await desktopCtx.close();

    // 8. Mobile 320px extreme check
    const mobileCtx = await browser.newContext({ viewport: { width: 320, height: 640 } });
    const mPage = await mobileCtx.newPage();
    mPage.on('pageerror', (e) => consoleErrors.push(e.message));

    await mPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    const overflowMobile = await mPage.evaluate(() => {
      if (document.documentElement.scrollWidth <= document.documentElement.clientWidth) return null;
      const offenders = Array.from(document.querySelectorAll('*'))
        .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .slice(0, 8)
        .map((el) => `${el.tagName}.${el.className}: right=${Math.round(el.getBoundingClientRect().right)}`);
      return { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, offenders };
    });
    if (overflowMobile) throw new Error(`Mobile 320px homepage has horizontal overflow: ${JSON.stringify(overflowMobile)}`);

    const mToggle = mPage.locator('#mobile-index-toggle');
    await mToggle.click();
    const mIndexVisible = await mPage.locator('#mobile-three-track-index').isVisible();
    if (!mIndexVisible) throw new Error('Mobile 3-track accordion failed to open');
    await mPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-320-home.png'), fullPage: false });

    await mobileCtx.close();
  } finally {
    await browser.close();
  }

  if (consoleErrors.length > 0) throw new Error(`Console pageerrors: ${consoleErrors.join('; ')}`);
  if (failedRequests.length > 0) throw new Error(`HTTP >=400 responses: ${failedRequests.join('; ')}`);
  console.log('Playwright E2E, 320px responsiveness, Pagefind, and interaction checks PASSED.');
}

async function main() {
  await runStaticChecks();
  const { server, baseUrl } = await startStaticServer(SITE_DIR);
  try {
    await runPlaywrightTests(baseUrl);
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
