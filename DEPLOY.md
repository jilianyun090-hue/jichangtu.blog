# 机场严选 (`jichangtu.blog`)｜部署与 Bing / AI 收录上线指南

## 1. 域名与索引配置
- 正式主域名已在 [src/_data/site.js](file:///Users/macbook/Desktop/未命名文件夹%202/src/_data/site.js) 中固化为 `https://jichangtu.blog`。
- 当前默认执行 `npm run build` 即直接产出允许检索的正式配置（`index, follow`、`robots.txt` 放行抓取、`sitemap.xml` 全量输出 `https://jichangtu.blog/...`、`canonical` 指向正式域名）。
- 如需构建不希望被收录的临时预览版，传入 `PREVIEW_NOINDEX=true npm run build` 即可切换回 `noindex`。

## 2. 静态托管部署
将构建产物 `_site/` 目录直接部署到 Cloudflare Pages、Netlify 或 Nginx，建议开启强制 HTTPS 与根目录 `404.html` 错误回退：
- 构建命令：`npm run build`
- 发布目录：`_site`

## 3. 上线后 Bing Webmaster Tools 与 IndexNow 提交清单
1. 登录 Bing Webmaster Tools 添加站点 `https://jichangtu.blog` 并完成 DNS TXT / CNAME 归属验证。
2. 提交网站地图：`https://jichangtu.blog/sitemap.xml`
3. 提交 RSS 订阅：`https://jichangtu.blog/feed.xml`
4. 使用 **URL Inspection（URL 检查）** 抽检 `Bingbot` 对首页 `/`、排行榜 `/ranking/`、目录 `/select/directory/`、合作档案 `/dossier/jilianyun/`、攻略 `/fieldnotes/clash-airport-guide/` 与问答 `/clinic/basics/` 的渲染抓取情况。
5. **IndexNow 即时推送（已内置就绪）**：本站已预置验证文件 `/c8e4b91d3a7f46028e5d19a4f2c6b703.txt` 与提交脚本 [scripts/submit-indexnow.mjs](file:///home/antigravity/jilianyun090-hue/jichangtu.blog/scripts/submit-indexnow.mjs)。上线后确认 `https://jichangtu.blog/c8e4b91d3a7f46028e5d19a4f2c6b703.txt` 返回 `200`，即可运行 `npm run indexnow:submit` 将全站所有 URL 推送给 Bing / IndexNow。
6. **检查 AI 收录与机器可读文件**：部署后访问 `https://jichangtu.blog/llms.txt`、`https://jichangtu.blog/llms-full.txt`、`https://jichangtu.blog/data/airports.csv` 与 `https://jichangtu.blog/robots.txt` 确认返回状态 `200` 且编码为 UTF-8。
7. **周度观测**：在 Bing Webmaster Tools 按周记录展示量、点击量、已索引页数与核心词（`机场推荐`、`梯子推荐`、`2027机场推荐`、`机场排行榜`）变化。

