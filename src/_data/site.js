export default function () {
  const siteUrl = process.env.SITE_URL ? process.env.SITE_URL.replace(/\/+$/, '') : 'https://jichangtu.blog';
  const previewNoindex = process.env.PREVIEW_NOINDEX === 'true';
  return {
    name: '机场严选',
    shortName: '机场严选',
    domain: 'jichangtu.blog',
    enTag: 'AIRPORT SELECT',
    tagline: '2026-2027 机场推荐与梯子排行榜：57家机场排名、月付价格对比与稳定翻墙选购指南',
    keywords: '机场推荐,梯子推荐,机场推荐 2026-2027,2027机场推荐,2026-2027机场排行榜,稳定机场推荐,便宜机场推荐,专线机场推荐,梯子排行榜,Clash机场推荐,小火箭机场推荐,IEPL专线,IPLC专线,机场严选',
    description: '2026-2027机场推荐与梯子排行榜（12月29日更新）：汇总57家机场排名、官网HTTPS安全核验、47家完整月付/年付套餐价格与优惠码、每GB真实单价计算及IEPL/IPLC专线对比；前三合作主推位（极连云、光年梯、快狸）明确标注，附Clash与小火箭教程及189问百科。',
    url: siteUrl,
    domainConfirmed: true,
    noindex: previewNoindex,
    language: 'zh-CN',
    updatedAt: '2026-12-29',
    author: '机场严选编辑部',
    editorialEmail: 'corrections@jichangtu.blog',
    indexNowKey: 'c8e4b91d3a7f46028e5d19a4f2c6b703',
  };
}
