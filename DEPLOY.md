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
4. 使用 **URL Inspection（URL 检查）** 抽检 `Bingbot` 对首页 `/`、目录 `/select/directory/`、合作档案 `/dossier/jilianyun/`、攻略 `/fieldnotes/clash-airport-guide/` 与问答 `/clinic/basics/` 的渲染抓取情况。
5. **配置 IndexNow 即时推送**：在 [IndexNow](https://www.indexnow.org/) 生成一个 Key（例如 `your-key.txt`），放置到 `src/` 并加入 `eleventy.config.js` 的 `addPassthroughCopy` 后发布，即可用脚本向 `https://api.indexnow.org/indexnow` 推送新发布或更新的 URL。
6. **检查 AI 收录文件**：部署后访问 `https://jichangtu.blog/llms.txt` 与 `https://jichangtu.blog/robots.txt` 确认返回状态 `200` 且编码为 UTF-8。
7. **周度观测**：在 Bing Webmaster Tools 按周记录展示量、点击量、已索引页数与核心词变化。
