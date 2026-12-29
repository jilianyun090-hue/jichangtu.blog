import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const providersPath = path.join(__dirname, 'providers.json');

function parseGb(trafficStr) {
  if (!trafficStr) return null;
  const m = String(trafficStr).match(/(\d+(?:\.\d+)?)\s*(TB|T|GB|G)/i);
  if (!m) return null;
  const val = parseFloat(m[1]);
  return /^T/i.test(m[2]) ? val * 1024 : val;
}

function parseMonthlyPrice(priceText) {
  if (!priceText) return null;
  const explicitMonthly = String(priceText).match(/[¥￥]\s*(\d+(?:\.\d+)?)\s*\/\s*月/);
  if (explicitMonthly) return parseFloat(explicitMonthly[1]);
  if (/\/\s*年|一次性|不限时|永久/.test(priceText)) return null;
  const generic = String(priceText).match(/[¥￥]\s*(\d+(?:\.\d+)?)/);
  return generic ? parseFloat(generic[1]) : null;
}

function classifyRoute(p) {
  if (p.riskStatus && p.riskStatus !== 'normal') {
    return { grade: '⚠️ 高危预警', shortType: '已跑路/高危', tierCode: 'RISK', isSpecialLine: false };
  }
  const r = String(p.routes || '');
  if (!r) {
    return { grade: 'D 待核验', shortType: '线路待核验', tierCode: 'D', isSpecialLine: false };
  }
  const hasDedicated = /IPLC|IEPL|物理内网|全专线|全物理专线|企业级.*专线/i.test(r);
  const hasHybrid = /混合|中转|BGP|直连/i.test(r);
  if (hasDedicated && !hasHybrid) {
    return { grade: 'A 专线', shortType: 'IPLC/IEPL专线', tierCode: 'A', isSpecialLine: true };
  }
  if (hasDedicated || (/专线/.test(r) && !/直连/.test(r))) {
    return { grade: 'B 专线+优化', shortType: '专线/BGP优化', tierCode: 'B', isSpecialLine: true };
  }
  return { grade: 'C 中转/直连', shortType: '中转/直连', tierCode: 'C', isSpecialLine: false };
}

function classifyRisk(p) {
  if (p.riskStatus === 'defunct') return { label: '跑路失联', level: '高危拦截' };
  if (p.riskStatus === 'high_risk') return { label: '高危预警', level: '高危拦截' };
  if (p.verification === 'link_verified' && p.price && p.routes) return { label: '低（HTTPS已核验）', level: '低' };
  if (p.publishLink && p.price) return { label: '中（需留意官网提示）', level: '中' };
  return { label: '待补齐资料', level: '待核验' };
}

function computePositioning(p, routeInfo, effectiveLowestMonthly) {
  if (p.riskStatus !== 'normal') return '高危拦截';
  const unlockStr = (p.unlock?.services || []).join(' ');
  const isAi = /ChatGPT|Claude|Gemini|AI/i.test(unlockStr);
  if (p.price?.entryMonthly && p.price.entryMonthly >= 35) return '高端专线';
  if (effectiveLowestMonthly !== null && effectiveLowestMonthly <= 10) return '高性价比';
  if (isAi && routeInfo.isSpecialLine) return 'AI 工具适用';
  if (p.price?.hasPayAsYouGo) return '主力/按量备选';
  if (routeInfo.isSpecialLine) return '稳定专线';
  return '日常备选';
}

export default function () {
  const providers = JSON.parse(fs.readFileSync(providersPath, 'utf8'));

  const rows = providers.map((p) => {
    const routeInfo = classifyRoute(p);
    const riskInfo = classifyRisk(p);
    const entryMonthly = p.price?.entryMonthly ?? null;
    const entryYearly = p.price?.entryYearly ?? null;
    const yearlyMonthlyEq = entryYearly ? +(entryYearly / 12).toFixed(1) : null;

    let effectiveLowestMonthly = null;
    if (entryMonthly !== null && yearlyMonthlyEq !== null) {
      effectiveLowestMonthly = +Math.min(entryMonthly, yearlyMonthlyEq).toFixed(1);
    } else if (entryMonthly !== null) {
      effectiveLowestMonthly = +entryMonthly.toFixed(1);
    } else if (yearlyMonthlyEq !== null) {
      effectiveLowestMonthly = yearlyMonthlyEq;
    }

    let mainPlan = null;
    if (p.price && Array.isArray(p.price.plans)) {
      for (const pl of p.price.plans) {
        if (/一次性|不限时|永久/.test(`${pl.name} ${pl.traffic} ${pl.notes}`)) continue;
        const mPrice = parseMonthlyPrice(pl.priceText);
        const gb = parseGb(pl.traffic);
        if (mPrice !== null && gb !== null && gb > 0) {
          mainPlan = {
            name: pl.name,
            price: mPrice,
            gb,
            perGb: +(mPrice / gb).toFixed(3),
            trafficText: pl.traffic,
          };
          break;
        }
      }
    }

    const unlockServices = p.unlock?.services || [];
    const supportsAi = unlockServices.some((s) => /ChatGPT|Claude|Gemini|AI/i.test(s));
    const supportsStreaming = unlockServices.some((s) => /Netflix|Disney|YouTube|TikTok|流媒体|视频/i.test(s));
    const isUnlimitedDevices = /不限/.test(String(p.deviceLimit || ''));
    const hasPayg = Boolean(p.price?.hasPayAsYouGo);
    const hasCoupon = Boolean(p.coupon && p.coupon.code);

    // Transparent data-completeness score (0–10, computed strictly from verified/disclosed fields, NO speedtest fabrication)
    let infoScore = 0;
    if (p.riskStatus === 'normal') {
      if (p.verification === 'link_verified') infoScore += 2.0;
      else if (p.publishLink) infoScore += 1.0;
      if (p.price) infoScore += 2.0;
      if (routeInfo.tierCode === 'A') infoScore += 2.0;
      else if (routeInfo.tierCode === 'B') infoScore += 1.5;
      else if (routeInfo.tierCode === 'C') infoScore += 1.0;
      if (supportsAi || supportsStreaming) infoScore += 1.5;
      if (isUnlimitedDevices) infoScore += 1.0;
      if (hasPayg) infoScore += 0.8;
      if (hasCoupon) infoScore += 0.7;
    }
    infoScore = +infoScore.toFixed(1);

    const positioning = computePositioning(p, routeInfo, effectiveLowestMonthly);

    return {
      ...p,
      routeInfo,
      riskInfo,
      entryMonthly,
      entryYearly,
      yearlyMonthlyEq,
      effectiveLowestMonthly,
      mainPlan,
      supportsAi,
      supportsStreaming,
      isUnlimitedDevices,
      hasPayg,
      hasCoupon,
      infoScore,
      positioning,
    };
  });

  const normalRows = rows.filter((r) => r.riskStatus === 'normal');

  const byCheapMonthly = [...normalRows]
    .filter((r) => r.entryMonthly !== null)
    .sort((a, b) => a.entryMonthly - b.entryMonthly || a.displayOrder - b.displayOrder);

  const byCheapYearly = [...normalRows]
    .filter((r) => r.yearlyMonthlyEq !== null)
    .sort((a, b) => a.yearlyMonthlyEq - b.yearlyMonthlyEq || a.displayOrder - b.displayOrder);

  const byPerGb = [...normalRows]
    .filter((r) => r.mainPlan !== null)
    .sort((a, b) => a.mainPlan.perGb - b.mainPlan.perGb || a.displayOrder - b.displayOrder);

  const bySpecialLine = normalRows.filter((r) => r.routeInfo.isSpecialLine);
  const byPayg = normalRows.filter((r) => r.hasPayg);
  const byAiUnlock = normalRows.filter((r) => r.supportsAi);
  const byUnlimitedDevice = normalRows.filter((r) => r.isUnlimitedDevices);
  const byCoupon = normalRows.filter((r) => r.hasCoupon);
  const riskWatchlist = rows.filter((r) => r.riskStatus !== 'normal' || !r.price || r.verification !== 'link_verified');

  return {
    rows,
    top10: rows.slice(0, 10),
    top3: rows.slice(0, 3),
    rank11to20: rows.slice(10, 20),
    byCheapMonthly,
    byCheapYearly,
    byPerGb,
    bySpecialLine,
    byPayg,
    byAiUnlock,
    byUnlimitedDevice,
    byCoupon,
    riskWatchlist,
    stats: {
      total: rows.length,
      priced: rows.filter((r) => r.price).length,
      unpriced: rows.filter((r) => !r.price).length,
      publishedLinks: rows.filter((r) => r.publishLink).length,
      httpsVerified: rows.filter((r) => r.verification === 'link_verified').length,
      specialLineCount: bySpecialLine.length,
      paygCount: byPayg.length,
      aiCount: byAiUnlock.length,
      unlimitedDeviceCount: byUnlimitedDevice.length,
      couponCount: byCoupon.length,
      riskBlockedCount: rows.filter((r) => r.riskStatus !== 'normal').length,
    },
  };
}
