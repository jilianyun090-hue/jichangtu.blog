import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function getImageSize(filePath) {
  try {
    const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', filePath], { encoding: 'utf8' });
    const w = Number(out.match(/pixelWidth:\s*(\d+)/)?.[1] || 0);
    const h = Number(out.match(/pixelHeight:\s*(\d+)/)?.[1] || 0);
    return w > 0 && h > 0 ? { width: w, height: h } : { width: 192, height: 192 };
  } catch {
    return { width: 192, height: 192 };
  }
}

async function main() {
  const rawProviders = JSON.parse(await fs.readFile(path.join(ROOT, 'sources', 'providers.raw.json'), 'utf8'));
  const report = JSON.parse(await fs.readFile(path.join(ROOT, 'audit', 'link-verification-report.json'), 'utf8'));

  const logoBySlug = new Map();
  for (const l of report.logos) {
    if (l.localPath) {
      const absPath = path.join(ROOT, 'src', l.localPath.replace(/^\//, ''));
      const dims = getImageSize(absPath);
      logoBySlug.set(l.slug, {
        localPath: l.localPath, sourceUrl: l.sourceUrl,
        width: dims.width, height: dims.height,
        authStatus: 'user-provided-pending-brand-auth',
      });
    }
  }

  const checkByOrder = new Map(report.providers.map((c) => [c.displayOrder, c]));

  const normalized = rawProviders.map((p) => {
    const check = checkByOrder.get(p.displayOrder);
    const logo = logoBySlug.get(check.slug) || null;
    const isVerified = Boolean(check.recommendedPublishLink);

    const evidence = [
      {
        fact: `服务商展示顺位 #${String(p.displayOrder).padStart(2, '0')}（${p.placement === 'sponsored' ? '合作推荐席位' : '目录收录序列'}）`,
        source: '编辑部初始清单 providers.json',
        date: '2026-12-08',
        category: 'user-submission',
      },
      {
        fact: isVerified
          ? `注册入口经 HTTPS/DNS/跳转核验通过（HTTP ${check.probe.httpStatus}，无跨域名跳转，无裸IP）`
          : `注册入口进入人工核验队列：${check.issues.join('；')}`,
        source: '机场严选自动化链接安全核验记录',
        date: '2026-12-08',
        category: 'link-probe',
      },
    ];

    if (logo) {
      evidence.push({
        fact: `品牌图标已从提供地址本地化至 ${logo.localPath}（${logo.width}x${logo.height}px），待补充品牌方书面授权`,
        source: logo.sourceUrl,
        date: '2026-12-08',
        category: 'user-submission',
      });
    }

    return {
      displayOrder: p.displayOrder, slug: check.slug, name: p.name,
      dossierCode: `DS-${String(p.displayOrder).padStart(3, '0')}`,
      placement: p.placement, registrationUrl: p.registrationUrl,
      verification: isVerified ? 'link_verified' : 'manual_review',
      publishLink: isVerified, manualQueueReasons: check.issues,
      probeHost: check.probe.host, probeHttpStatus: check.probe.httpStatus,
      price: null, protocols: null, traffic: null, routes: null,
      clients: null, unlock: null, ipType: null, refundPolicy: null,
      logo, evidence,
    };
  });

  const outDir = path.join(ROOT, 'src', '_data');
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, 'providers.json'), JSON.stringify(normalized, null, 2), 'utf8');
  console.log(`Wrote ${normalized.length} providers to src/_data/providers.json`);
}

main();
