#!/usr/bin/env python3
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KW_PATH = ROOT / "sources" / "keywords.txt"
Q_PATH = ROOT / "sources" / "questions.txt"
INTENT_CSV = ROOT / "audit" / "intent-map.csv"
DEDUP_CSV = ROOT / "audit" / "dedup-audit.csv"

def map_keyword(kw: str):
    k = kw.lower()
    if "clash verge" in k or "clash meta" in k or "clash" in k:
        return ("客户端适配", "/decode/clients/clash-verge-rev/", "客户端指南+规则边界", "clash")
    if "shadowrocket" in k or "小火箭" in k:
        return ("客户端适配", "/decode/clients/shadowrocket/", "iOS客户端指南与规则", "shadowrocket")
    if "quantumult" in k or "圈 x" in k:
        return ("客户端适配", "/decode/clients/quantumult-x/", "Quantumult X 适配边界", "quantumult-x")
    if "surge" in k:
        return ("客户端适配", "/decode/clients/surge/", "Surge 生态与边界", "surge")
    if "stash" in k:
        return ("客户端适配", "/decode/clients/stash/", "Stash 与 Clash 配置关系", "stash")
    if "v2rayn" in k or "v2rayng" in k:
        return ("客户端适配", "/decode/clients/v2rayn/", "Windows/Android v2rayN/NG指南", "v2rayn")
    if "sing-box" in k:
        return ("客户端适配", "/decode/clients/sing-box/", "sing-box 内核说明", "sing-box")
    if "hiddify" in k:
        return ("客户端适配", "/decode/clients/hiddify/", "Hiddify 跨平台客户端", "hiddify")
    if any(x in k for x in ["优惠码", "折扣码", "优惠活动", "试用", "一元"]):
        return ("价格与试用", "/select/offers/", "优惠核验规则与试用清单", "offers")
    if any(x in k for x in ["便宜", "低价", "性价比", "按量", "不限时", "流量包", "月付", "年付", "学生", "小流量", "大流量"]):
        return ("预算与计费", "/select/budget/", "预算分级与成本折算模型", "budget")
    if any(x in k for x in ["iplc", "iepl", "专线", "中转", "直连", "bgp", "cn2", "低延迟", "晚高峰"]):
        if kw in ("专线机场推荐",):
            return ("核心选购", "/select/", "选购中心（专线与目录总览）", "select-hub")
        return ("线路与传输", "/decode/network/routes-and-transit/", "IPLC/IEPL/中转/直连技术解析", "routes")
    if any(x in k for x in ["原生 ip"]):
        return ("IP与出口", "/decode/network/ip-reputation/", "原生IP/住宅IP与出口信誉", "ip")
    if any(x in k for x in ["chatgpt", "netflix", "disney", "tiktok", "流媒体"]):
        return ("应用场景", "/select/use-cases/", "AI与影音场景网络需求清单", "use-cases")
    if kw in ("机场推荐", "机场推荐 2026-2027", "2026-2027 机场推荐", "稳定机场推荐", "机场排行榜"):
        return ("核心选购", "/", "机场严选首页（2026-2027机场推荐与排行榜）", "home")
    if any(x in k for x in ["排行榜", "天梯榜", "目录", "导航", "知乎", "github", "reddit", "老牌", "靠谱", "高速", "好用"]):
        return ("目录检索", "/select/directory/", "57家机场排行榜与安全核验总表", "directory")
    if any(x in k for x in ["梯子", "翻墙", "科学上网", "魔法上网"]):
        return ("选购中心", "/select/", "选购中心（工具分类与筛选决策）", "select")
    return ("选购中心", "/select/", "选购中心总览", "select")

def map_question(q: str):
    ql = q.lower()
    if any(x in ql for x in ["怎么看", "测速", "延迟", "丢包", "晚高峰", "白天快晚上慢", "速度慢", "节点越多", "节点地区", "香港节点", "台湾节点", "日本节点", "新加坡节点", "美国节点", "专线", "iplc", "iepl", "中转", "直连", "倍率", "节点是什么意思"]):
        if "倍率" in ql or "流量" in ql:
            return ("billing-risk", "/clinic/billing-risk/", "套餐计费与流量风险")
        return ("routes-speed", "/clinic/routes-speed/", "线路架构、节点与速度诊断")
    if any(x in ql for x in ["导入", "clash", "shadowrocket", "小火箭", "v2ray", "stash", "quantumult", "surge", "sing-box", "hiddify", "mihomo", "安卓", "iphone", "windows", "mac", "代理软件"]):
        if "导入" in ql or "连接失败" in ql:
            return ("troubleshooting", "/clinic/troubleshooting/", "连接故障与断联应急")
        return ("clients", "/clinic/clients/", "客户端选型与配置")
    if any(x in ql for x in ["连不上", "失效", "全红", "超时", "打不开", "联系不上", "不能用", "被封", "换域名", "公告", "备用官网", "备用地址", "泄露", "账号被封", "跑路后", "打不开时"]):
        return ("troubleshooting", "/clinic/troubleshooting/", "连接故障与断联应急")
    if any(x in ql for x in ["netflix", "disney", "youtube", "tiktok", "chatgpt", "gemini", "claude", "流媒体", "ai 工具", "原生 ip", "住宅 ip", "动态 ip", "静态 ip", "外贸", "留学生", "程序员", "跨境电商", "短视频", "打游戏", "游戏加速"]):
        return ("streaming-ai", "/clinic/streaming-ai/", "AI工具、流媒体与IP属性")
    if any(x in ql for x in ["流量", "100g", "按量", "不限时", "月付", "季付", "年付", "便宜", "低价", "性价比", "优惠码", "折扣码", "优惠活动", "免费试用", "一元试用", "试用", "跑路", "购买前", "设备数", "设备数量", "多人共用", "共享账号", "分享给别人", "自建", "套餐名字", "购买后", "长期使用", "降低风险", "对比套餐"]):
        return ("billing-risk", "/clinic/billing-risk/", "套餐计费与流量风险")
    return ("basics", "/clinic/basics/", "基础概念与榜单辨伪")

def main():
    kws = [line.strip() for line in KW_PATH.read_text(encoding="utf-8").splitlines() if line.strip() and not line.strip().startswith("#")]
    qs = [line.strip() for line in Q_PATH.read_text(encoding="utf-8").splitlines() if line.strip()]
    seen_kw, seen_q, rows = set(), set(), []
    for idx, kw in enumerate(kws, 1):
        intent, canonical, page_title, cluster = map_keyword(kw)
        dup_flag = "duplicate-in-raw" if kw in seen_kw else "unique"
        seen_kw.add(kw)
        rows.append(["keyword", idx, kw, intent, canonical, page_title, cluster, dup_flag])
    for idx, q in enumerate(qs, 1):
        topic, canonical, topic_title = map_question(q)
        dup_flag = "duplicate-in-raw" if q in seen_q else "unique"
        seen_q.add(q)
        rows.append(["question", idx, q, f"问题诊所:{topic_title}", canonical, topic_title, topic, dup_flag])

    with INTENT_CSV.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["sourceType", "index", "rawText", "intent", "canonicalUrl", "targetTitle", "cluster", "rawStatus"])
        w.writerows(rows)

    dedup_rows = [
        ["(未提供旧站URL-参考Network Atlas)", "/", "Network Atlas 首页", "SIGNAL 信号志｜好的网络连接，不应该靠运气", "核心选购与目录总览", "结构/设计/顺序完全重制", "彻底更换视觉Token与首屏叙事", "keep-new-canonical"],
        ["(未提供旧站URL-待交叉审计)", "/select/", "梯子/机场聚合页(旧站想定)", "选购中心：从预算、设备与风险边界出发", "选购决策", "高意图重叠风险", "泛词收束至单一主页面避免门页", "consolidate-to-canonical"],
        ["(未提供旧站URL-待交叉审计)", "/select/directory/", "机场天梯榜(旧站想定)", "全量服务目录与核验状态台账", "目录检索", "品牌列表重叠", "保留providers.json顺序，未知字段null", "keep-with-verification"],
        ["(未提供旧站URL-待交叉审计)", "/dossier/jilianyun/", "极连云测评(旧站想定)", "极连云品牌档案 [DS-001]", "品牌档案与搜索词澄清", "品牌意图重叠", "档案+证据时间线+服务边界澄清", "keep-evidence-only"],
        ["(未提供旧站URL-待交叉审计)", "/clinic/basics/", "常见问题FAQ(旧站想定)", "问题诊所（189问全量聚类）", "问答长尾覆盖", "结构重构", "全量保留189问原句锚点", "keep-all-186-questions"],
    ]
    with DEDUP_CSV.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["oldURL", "newURL", "oldTitle", "newTitle", "intent", "overlap", "evidence", "decision"])
        w.writerows(dedup_rows)
    print(f"Mapped {len(kws)} keywords and {len(qs)} questions.")

if __name__ == "__main__":
    main()
