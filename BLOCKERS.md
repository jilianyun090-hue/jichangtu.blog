# SIGNAL 信号志｜阻塞项与待补证清单 (BLOCKERS.md)

最后核对时间：2026-12-08

本文档如实记录当前环境中**尚未提供、无法自行核验或受限于授权与实际测试条件**的阻塞项。建站框架、数据校验、合规披露与已核验结构内容均已完成开发，**未虚构任何缺失字段、价格、套餐或实测数值**。

---

## 1. 商业与生产发布待核验项（已确认正式域名 `https://jichangtu.blog`）

1. **正式品牌域名已确认（`https://jichangtu.blog`）**
   - 状态：已将 `https://jichangtu.blog` 写入全站 `canonical`、`sitemap.xml`、`robots.txt`、`llms.txt` 与 `feed.xml`；生产级 HTTPS 托管及 Bing Webmaster Tools 归属验证需在服务器/CDN 上线时完成。

2. **旧站源码、URL 列表、Sitemap 与历史文章全集未提供**
   - 现状：当前去重基准仅能基于项目说明书中对 `Network Atlas` 的约束、待审 `ARTICLE-BACKLOG.md` 及公开搜索摘要。
   - 风险：如本项目实质为旧站域名迁移或同主体改版，缺乏旧站全量 URL 无法生成逐页 `301` 映射表，也不能与旧文做逐段字符 n-gram 跨站查重。
   - 解除条件：补充旧站源码/导出的 URL 与正文文本后，更新 `audit/dedup-audit.csv` 并输出 `redirects` 规则。

3. **56 家服务商套餐价格、流量配额、协议、线路、解锁与退款政策尚未实测/官方核验**
   - 现状：按项目规范，全部未知字段（`price`、`protocols`、流量、线路、客户端兼容、流媒体/AI 解锁、IP 类型、退款政策）均保持 `null`（前台明确显示“待核验”），不虚构数值，不凭猜测评分。
   - 解除条件：逐家完成官网套餐采集或真实账号购买实测，并按模板记录：**测试环境、运营商（电信/联通/移动）、样本量、测试时段、直连基线、失败次数**后方可填入。

4. **Logo 商标授权与 `山海` 图片直链缺失**
   - 现状：
     - 15 家提供 `i.ibb.co` 直链的 Logo（瞬云、寰宇云、极连云、光年梯、极速云、全球云、光速云、奈云、隐云、Edge-X、lizione、山水云、可达加速器、迅达VPN、边界云）已下载并本地化至 `src/assets/logos/`（按要求应用，但数据中标注 `logoAuthStatus: "user-provided-pending-brand-auth"`，建议补充品牌方书面/邮件商标使用授权）。
     - `山海` 提供的地址 `https://ibb.co/dsVwTgx2` 为网页展示页而非图片直链，且自动化探测超时未取得直链（详见 `audit/link-verification-report.json`），当前暂用排版文字徽标替代。

5. **19 家服务商注册链接进入人工复核队列（`publishLink: false`）**
   - 触发规则包括：非 HTTPS (`http://`)、域名重复、裸 IP 地址、跳转至裸 IP、HTTP 探测异常 (403/521/超时) 及未确认归属的跨域名跳转。详细清单见 `audit/link-verification-report.json`。

6. **补充条目与备选推广链接未纳入原 `providers.json` 主序列**
   - 原始文本末尾另附有 `Runway Cloud（拼好连）`（不在 56 条 JSON 数组中）、`极连云` 另外 3 条备选 aff 链接（`vipmjj01`、`ydto01`、`5844993lb01`）以及 2 个跳转域（`airportgo.org/go.php`、`jichang-go.org/go.php`），已转入人工台账核实归属，不擅自插入主表顺序。
   - 账号星球推广后台凭据信息已完全隔离于代码库之外，**严禁**写入任何前端、数据文件或 Git 提交中。

---

## 2. 搜索数据与连续观测阻塞项

- **真实地区/设备端 Bing SERP 与历史观测**：当前尚未建立按周持续观测中国大陆/海外不同地区 Bing 自然排名、RDAP 注册年龄与历史快照对照表；上线后需在 Bing Webmaster Tools 接入后按周填入真实展现、点击、索引与品牌组合词数据。
