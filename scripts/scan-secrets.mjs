import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const FORBIDDEN_PATTERNS = [
  new RegExp(['ch-admin', 'accountboy', 'com'].join('\\.'), 'i'),
  new RegExp(['acceboy', 'com'].join('\\.'), 'i'),
  /123456/,
  /ghp_[A-Za-z0-9]{20,}/,
  /AIza[0-9A-Za-z\-_]{30,}/,
  /sk-[A-Za-z0-9]{20,}/,
  /BEGIN PRIVATE KEY/,
];

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    if (['node_modules', '.git', 'screenshots', 'playwright-report', 'test-results'].includes(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...(await walk(full)));
    else if (/\.(html|js|mjs|ts|json|njk|md|css|xml|txt|csv)$/i.test(e.name)) files.push(full);
  }
  return files;
}

async function main() {
  const targets = [path.join(ROOT, 'src'), path.join(ROOT, 'scripts')];
  const siteDir = path.join(ROOT, '_site');
  try { await fs.access(siteDir); targets.push(siteDir); } catch {}

  const hits = [];
  for (const dir of targets) {
    const files = await walk(dir);
    for (const file of files) {
      if (file.endsWith('scan-secrets.mjs')) continue;
      const content = await fs.readFile(file, 'utf8');
      for (const pat of FORBIDDEN_PATTERNS) {
        if (pat.source === '123456') {
          if (new RegExp(['账号', '密码', 'dybk', 'account' + 'boy'].join('|'), 'i').test(content) && pat.test(content)) hits.push(`${file}: matched credential context`);
          continue;
        }
        if (pat.test(content)) hits.push(`${file}: matched ${pat}`);
      }
    }
  }

  if (hits.length > 0) {
    console.error('Secret scan FAILED:\n' + hits.join('\n'));
    process.exit(1);
  }
  console.log('Secret scan PASSED: 0 leaks found.');
}

main();
