import fs from 'node:fs/promises';
import path from 'node:path';
import dns from 'node:dns/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PROVIDERS_PATH = path.join(ROOT, 'sources', 'providers.raw.json');
const LOGOS_PATH = path.join(ROOT, 'sources', 'logos.raw.json');
const LOGO_DIR = path.join(ROOT, 'src', 'assets', 'logos');
const OUT_REPORT = path.join(ROOT, 'audit', 'link-verification-report.json');

const IP_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const SLUG_MAP = {
  '极连云': 'jilianyun', '光年梯': 'guangnianti', '大佬云': 'dalaoyun', '二猫云': 'ermaoyun',
  'Lumina': 'lumina', '边缘节点': 'bianyuanjiedian', 'firefly': 'firefly', '环球梯': 'huanqiuti',
  '浪网': 'langwang', '迅达VPN': 'xundavpn', '迅达vpn': 'xundavpn', '云图': 'yuntu',
  '鲲鹏加速': 'kunpengjiasu', '灯塔机场': 'dengta', '极速云': 'jisuyun', '云界线': 'yunjiexian',
  '可信云': 'kexinyun', '山海机场': 'shanhai', '山海': 'shanhai', '青云梯': 'qingyunti',
  '跨界云': 'kuajieyun', '闪电鼠': 'shandianshu', '大哥云': 'dageyun', '9云': 'jiuyun',
  '影子vpn': 'yingzivpn', '花云': 'huayun', '微风网络': 'weifeng', 'NICE加速': 'nice',
  '全球云': 'quanqiuyun', '飞猫云': 'feimaoyun', '神行加速': 'shenxing', 'U1S1': 'u1s1',
  '龙猫云': 'longmaoyun', '瞬云': 'shunyun', '奈云': 'naiyun', '无忧链接': 'wuyou',
  '榴莲云': 'liulianyun', '山水云': 'shanshuiyun', '唯兔云': 'weituyun', '鲤云': 'liyun',
  'lizione': 'lizione', '隐云': 'yinyun', '速界': 'sujie', '熊猫': 'xiongmao',
  '锦云': 'jinyun', '99吧': '99ba', '哆啦A梦': 'doraemon', '灵猫': 'lingmao',
  '飞鸟': 'feiniao', '秒秒云': 'miaomiaoyun', '极速cloud': 'jisucloud',
  '边界云加速器': 'bianjieyun', '边界云': 'bianjieyun', '可达加速器': 'keda',
  '光速云': 'guangsuyun', 'Edge-X': 'edge-x', 'edge-x': 'edge-x', '寰宇云': 'huanyuyun',
  '星岛梦': 'xingdaomeng', '快狸': 'kuaili', '拼好连 (Runway Cloud)': 'pinhaolian', '拼好连': 'pinhaolian',
};

async function probeUrl(url) {
  const parsed = new URL(url);
  const host = parsed.hostname;
  const scheme = parsed.protocol.replace(':', '');
  const isBareIp = IP_RE.test(host);
  const isHttps = scheme === 'https';

  const result = {
    scheme, host, isHttps, isBareIp,
    dnsResolved: false, httpStatus: null, finalUrl: null,
    redirectedToDifferentHost: false, pageTitle: null, error: null,
  };

  try {
    await dns.lookup(host);
    result.dnsResolved = true;
  } catch (err) {
    result.error = `DNS失败: ${err.code || err.message}`;
    return result;
  }

  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(9000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      },
    });
    result.httpStatus = res.status;
    result.finalUrl = res.url;
    const finalHost = new URL(res.url).hostname;
    result.redirectedToDifferentHost = Boolean(finalHost && finalHost !== host);
    await res.text();
  } catch (err) {
    result.error = err.cause?.code ? `${err.message} (${err.cause.code})` : err.message;
  }
  return result;
}

async function downloadLogos(logos) {
  await fs.mkdir(LOGO_DIR, { recursive: true });
  const results = [];
  for (const [rawName, sourceUrl] of logos) {
    const slug = SLUG_MAP[rawName] || SLUG_MAP[rawName.toLowerCase()] || rawName.toLowerCase();
    const parsed = new URL(sourceUrl);
    let ext = path.extname(parsed.pathname).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(ext)) ext = '';

    const entry = {
      rawName, slug, sourceUrl,
      isDirectImageUrl: parsed.hostname === 'i.ibb.co',
      localPath: null, contentType: null, bytes: 0, status: 'pending', error: null,
    };

    try {
      const res = await fetch(sourceUrl, {
        signal: AbortSignal.timeout(10000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SIGNAL-AssetAudit/1.0)' },
      });
      const ctype = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      entry.contentType = ctype;
      if (ctype.startsWith('image/')) {
        const buf = Buffer.from(await res.arrayBuffer());
        entry.bytes = buf.length;
        if (!ext) {
          const map = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/svg+xml': '.svg' };
          ext = map[ctype] || '.bin';
        }
        const filename = `${slug}${ext}`;
        await fs.writeFile(path.join(LOGO_DIR, filename), buf);
        entry.localPath = `/assets/logos/${filename}`;
        entry.status = 'localized_pending_brand_auth';
      } else {
        entry.status = 'manual_review';
        entry.error = `非图片类型: ${ctype}`;
      }
    } catch (err) {
      entry.status = 'failed';
      entry.error = err.message;
    }
    results.push(entry);
  }
  return results;
}

async function main() {
  const providers = JSON.parse(await fs.readFile(PROVIDERS_PATH, 'utf8'));
  const logos = JSON.parse(await fs.readFile(LOGOS_PATH, 'utf8'));

  const hostCounts = new Map();
  const nameCounts = new Map();
  for (const p of providers) {
    const h = new URL(p.registrationUrl).hostname;
    hostCounts.set(h, (hostCounts.get(h) || 0) + 1);
    const n = p.name.trim().toLowerCase();
    nameCounts.set(n, (nameCounts.get(n) || 0) + 1);
  }

  const checks = new Array(providers.length);
  let cursor = 0;
  async function worker() {
    while (cursor < providers.length) {
      const idx = cursor++;
      const p = providers[idx];
      const host = new URL(p.registrationUrl).hostname;
      const duplicateHost = (hostCounts.get(host) || 0) > 1;
      const duplicateName = (nameCounts.get(p.name.trim().toLowerCase()) || 0) > 1;
      const probe = await probeUrl(p.registrationUrl);

      const reasons = [];
      if (!probe.isHttps) reasons.push('非HTTPS链接(HTTP)');
      if (probe.isBareIp) reasons.push('裸IP地址');
      if (duplicateHost) reasons.push(`域名重复(${host})`);
      if (duplicateName) reasons.push('名称重复');
      if (!probe.dnsResolved) reasons.push('DNS不可解析');
      else if (probe.httpStatus === null || probe.httpStatus >= 400) {
        reasons.push(`HTTP探测异常(${probe.httpStatus ?? probe.error})`);
      }
      if (probe.redirectedToDifferentHost) reasons.push(`跨域名跳转(${probe.finalUrl})`);

      const manualQueue = reasons.length > 0;
      checks[idx] = {
        displayOrder: p.displayOrder, name: p.name, slug: SLUG_MAP[p.name],
        placement: p.placement, registrationUrl: p.registrationUrl,
        duplicateHost, probe, issues: reasons, manualQueue,
        recommendedPublishLink: !manualQueue,
      };
    }
  }

  await Promise.all(Array.from({ length: 8 }, () => worker()));
  const logoChecks = await downloadLogos(logos);

  const report = {
    checkedAt: new Date().toISOString(),
    summary: {
      totalProviders: providers.length,
      eligibleHttpsReachable: checks.filter((c) => c.recommendedPublishLink).length,
      manualQueueCount: checks.filter((c) => c.manualQueue).length,
      totalLogos: logos.length,
      localizedLogos: logoChecks.filter((l) => l.localPath).length,
    },
    providers: checks,
    logos: logoChecks,
  };

  await fs.mkdir(path.dirname(OUT_REPORT), { recursive: true });
  await fs.writeFile(OUT_REPORT, JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report.summary, null, 2));
}

main();
