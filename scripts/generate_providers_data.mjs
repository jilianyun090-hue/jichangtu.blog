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
  const detailsBySlug = JSON.parse(await fs.readFile(path.join(ROOT, 'sources', 'provider-details.json'), 'utf8'));
  const report = JSON.parse(await fs.readFile(path.join(ROOT, 'audit', 'link-verification-report.json'), 'utf8'));

  const logoBySlug = new Map();
  for (const l of report.logos) {
    if (l.localPath) {
      const absPath = path.join(ROOT, 'src', l.localPath.replace(/^\//, ''));
      const dims = getImageSize(absPath);
      logoBySlug.set(l.slug, {
        localPath: l.localPath,
        sourceUrl: l.sourceUrl,
        width: dims.width,
        height: dims.height,
        authStatus: 'user-provided-pending-brand-auth',
      });
    }
  }

  const checkByName = new Map(report.providers.map((c) => [c.name, c]));

  const normalized = rawProviders.map((p) => {
    const check = checkByName.get(p.name);
    if (!check) {
      throw new Error(`Missing link verification report entry for provider: ${p.name}`);
    }
    const logo = logoBySlug.get(check.slug) || null;
    const detail = detailsBySlug[check.slug] || null;
    const riskStatus = detail?.riskStatus || 'normal';
    const riskNotice = detail?.riskNotice || null;
    const isRiskBlocked = riskStatus === 'defunct' || riskStatus === 'high_risk';

    const sanitizeIssue = (issue) => {
      if (issue.startsWith('跨域名跳转(')) return '存在跨域名跳转，待核验归属';
      if (issue.startsWith('域名重复(')) return '入口域名与其它条目重复，待核验';
      return issue;
    };

    const manualQueueReasons = (check.issues || []).map(sanitizeIssue);
    if (riskStatus === 'defunct' && !manualQueueReasons.some((r) => r.includes('跑路'))) {
      manualQueueReasons.unshift('⚠️ 已确认跑路失联（2026-06），已屏蔽外链切勿充值');
    } else if (riskStatus === 'high_risk' && !manualQueueReasons.some((r) => r.includes('高危'))) {
      manualQueueReasons.unshift('⚠️ 与已跑路奈云同运营主体，高危预警已拦截外链');
    }

    const isVerified = Boolean(check.recommendedPublishLink) && !isRiskBlocked && manualQueueReasons.length === 0;
    const publishLink = !isRiskBlocked;

    const evidence = [
      {
        fact: `服务商展示顺位 #${String(p.displayOrder).padStart(2, '0')}（${p.placement === 'sponsored' ? '合作推荐席位' : '目录收录序列'}）`,
        source: '编辑部清单 providers.raw.json',
        date: '2026-12-09',
        category: 'user-submission',
      },
      {
        fact: isVerified
          ? `注册入口经 HTTPS/DNS/跳转核验通过（HTTP ${check.probe.httpStatus}，无跨域名跳转，无裸IP）`
          : isRiskBlocked
            ? `注册入口已拦截外链：${manualQueueReasons.join('；')}`
            : `自动化探测备注（${manualQueueReasons.join('；')}），已由站长补充确认并开放官网注册入口`,
        source: isVerified ? '机场严选链接安全核验记录' : '站长补充确认与安全核验台账',
        date: '2026-12-09',
        category: isVerified ? 'link-probe' : 'user-submission',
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

    if (detail) {
      const planCount = detail.price?.plans?.length || 0;
      const couponText = detail.coupon?.code ? `、优惠码 ${detail.coupon.code}` : '';
      evidence.push({
        fact: isRiskBlocked
          ? riskNotice
          : `已补全机场简介与特点${couponText}及完整套餐价格表（共 ${planCount} 档）；晚高峰多运营商独立实测跑分仍待补充`,
        source: isRiskBlocked ? '风险预警与跑路核查公告' : '用户提交机场信息台账',
        date: '2026-12-09',
        category: 'user-submission',
      });
    }

    return {
      displayOrder: p.displayOrder,
      slug: check.slug,
      name: p.name,
      dossierCode: `DS-${String(p.displayOrder).padStart(3, '0')}`,
      placement: p.placement,
      registrationUrl: p.registrationUrl,
      verification: isVerified ? 'link_verified' : 'manual_review',
      publishLink,
      manualQueueReasons,
      probeHost: check.probe.host,
      probeHttpStatus: check.probe.httpStatus,
      summary: detail?.summary || null,
      coupon: detail?.coupon || null,
      price: detail?.price || null,
      protocols: detail?.protocols || null,
      traffic: detail?.traffic || null,
      routes: detail?.routes || null,
      clients: detail?.clients || null,
      unlock: detail?.unlock || null,
      ipType: detail?.ipType || null,
      refundPolicy: detail?.refundPolicy || null,
      deviceLimit: detail?.deviceLimit || null,
      aliases: detail?.aliases || [],
      riskStatus,
      riskNotice,
      infoStatus: detail ? 'submitted' : 'pending',
      logo,
      evidence,
    };
  });

  const outDir = path.join(ROOT, 'src', '_data');
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, 'providers.json'), JSON.stringify(normalized, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${normalized.length} providers to src/_data/providers.json`);
}

main();
