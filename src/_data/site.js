export default function () {
  const siteUrl = process.env.SITE_URL ? process.env.SITE_URL.replace(/\/+$/, '') : 'https://jichangtu.blog';
  const previewNoindex = process.env.PREVIEW_NOINDEX === 'true';
  return {
    name: '机场严选',
    shortName: '机场严选',
    domain: 'jichangtu.blog',
    enTag: 'AIRPORT SELECT',
    tagline: '2026机场推荐、稳定梯子排行榜与机场实测指南',
    description: '2026机场推荐与梯子导航站：汇总57家机场官网安全核验状态、47家完整套餐价格与优惠码、便宜与专线机场怎么选、Clash与小火箭客户端教程、套餐算价器及189个常见问题解答。',
    url: siteUrl,
    domainConfirmed: true,
    noindex: previewNoindex,
    language: 'zh-CN',
    updatedAt: '2026-12-09',
    author: '机场严选编辑部',
    editorialEmail: 'corrections@jichangtu.blog',
  };
}
