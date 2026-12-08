# SIGNAL 信号志

中文网络消费决策、客户端架构与数字生活独立媒体站点。

## 技术栈
- **静态站点生成**: Eleventy 3 (`@11ty/eleventy`) + Nunjucks
- **客户端渐进增强**: TypeScript（编译至 `_ts_dist/` 并拷贝到 `/scripts/`）+ Web Animations API
- **样式系统**: 原生 CSS `@layer`、CSS Grid 12 列非对称编辑网格、语义化设计 Token
- **全站静态搜索**: Pagefind (`pagefind --site _site`)
- **数据校验与自动化验收**: Ajv JSON Schema 校验 + 秘密扫描 + Playwright 多端渲染与功能测试

## 常用命令
```bash
# 本地开发预览（含数据校验与TS编译）
npm run dev

# 完整生产/预览静态构建（含 Pagefind 索引）
npm run build

# 数据 Schema 与 189问/88词覆盖率校验
npm run validate:data

# 秘密与凭据泄露扫描
npm run audit:secrets

# 运行自动化验收测试（构建检查 + 断链/SEO检查 + Playwright 浏览器测试）
npm test
```

## 目录说明
- `sources/`：原始输入关键词、问题集与原始数据备份
- `audit/`：第一阶段调研、`dedup-audit.csv`、`intent-map.csv`、`design-tokens.json`、`wireframes.md` 与链接核验报告
- `schemas/`：JSON Schema 校验规则
- `src/`：网站数据 (`_data/`)、模板 (`_includes/`)、样式 (`styles/`)、TS 脚本 (`scripts/`) 与页面
- `BLOCKERS.md`：尚未完成或需人工核验的阻塞项清单
- `DEPLOY.md`：上线部署、Bing Webmaster Tools 与 IndexNow 提交指南
