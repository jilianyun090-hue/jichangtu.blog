#!/usr/bin/env python3
import csv
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INTENT_CSV = ROOT / "audit" / "intent-map.csv"
OUT_JSON = ROOT / "src" / "_data" / "clinic.json"

TOPIC_META = {
    "basics": {"slug": "basics", "title": "基础概念与榜单辨伪", "code": "CL-01", "summary": "厘清机场、VPN、代理订阅、梯子与推荐榜单的真实概念边界，避免被伪造评测与门页词误导。", "relatedUrl": "/select/", "relatedLabel": "前往选购决策中心", "diagnosisSteps": ["区分概念：日常所称“机场”指基于规则/隧道协议的订阅节点分发服务，而非传统企业 VPN。", "核验榜单：先看是否披露推广关系、是否区分合作推荐与实测结果、是否给出样本与日期。", "识别门页：不要仅因标题包含知乎/GitHub/Reddit就默认客观，核查独立出处。"]},
    "clients": {"slug": "clients", "title": "客户端选型与配置", "code": "CL-02", "summary": "覆盖 Clash Verge Rev (Mihomo)、Shadowrocket、v2rayN/NG、Stash、Quantumult X、Surge、sing-box 与 Hiddify 的平台匹配边界。", "relatedUrl": "/decode/", "relatedLabel": "查看客户端与内核手册", "diagnosisSteps": ["按系统选核：桌面优先开源活跃内核（Mihomo / sing-box）；iOS 需境外区 Apple ID。", "确认格式兼容：部分机场仅下发 Clash YAML 或通用 URI，混用须核对转换支持。", "警惕魔改安装包：所有客户端应从官方 GitHub Release 或官方应用商店获取。"]},
    "routes-speed": {"slug": "routes-speed", "title": "线路架构、节点与速度诊断", "code": "CL-03", "summary": "解析 IPLC/IEPL 专线、BGP 中转、直连线路与地区选择（港/台/日/新/美），解释延迟与实际带宽陷阱。", "relatedUrl": "/decode/network/routes-and-transit/", "relatedLabel": "阅读线路与交付路径解码", "diagnosisSteps": ["分清入口与出口：延迟（Ping/TCPing）仅反映握手往返，不代表视频吞吐量或抗丢包能力。", "理解晚高峰波动：20:00–23:00 为民用宽带国际出口拥塞高发期。", "理性看待节点数：节点数量不等于可用性。"]},
    "billing-risk": {"slug": "billing-risk", "title": "套餐计费与流量风险", "code": "CL-04", "summary": "梳理月付、年付、按量不限时、流量倍率、设备数限制与跑路风险控制，辅助制定止损线。", "relatedUrl": "/lab/cost/", "relatedLabel": "使用套餐成本实验室计算", "diagnosisSteps": ["先算实际单价：用总支出÷有效月数与扣除倍率后的实际可用GB衡量成本。", "控制锁定周期：优先月付或小额试用，避免一次性多年锁定。", "双供应商容灾：准备一套低门槛按量备用方案。"]},
    "streaming-ai": {"slug": "streaming-ai", "title": "AI工具、流媒体与IP属性", "code": "CL-05", "summary": "解释原生 IP、住宅 IP、动态/静态出口与 Netflix、Disney+、YouTube、TikTok、ChatGPT/Claude/Gemini 的访问条件。", "relatedUrl": "/select/use-cases/", "relatedLabel": "查看场景需求清单", "diagnosisSteps": ["出口 IP 信誉决定风控：AI 平台与流媒体对机房广播 IP 极其敏感。", "区域合规对齐：节点地区需与账号归属一致。", "不依赖口头全解锁承诺：以实际使用前小额验证为准。"]},
    "troubleshooting": {"slug": "troubleshooting", "title": "连接故障与断联应急", "code": "CL-06", "summary": "排查节点全红、连接超时、订阅导入失败、DNS 污染、官网打不开、跑路迁移与订阅链接泄露后的处理流程。", "relatedUrl": "/decode/network/dns-and-diagnostics/", "relatedLabel": "查看故障定位指南", "diagnosisSteps": ["核对系统时间与本地网络：设备时间偏差超过 60 秒常导致 TLS 握手失败。", "分离问题环节：先验证订阅地址能否更新，再判断本地系统代理冲突或节点超时。", "应对订阅泄露或停服：立即重置订阅 Token，切换备用域名或启用第二供应商应急。"]},
}

def answer_for(q: str) -> str:
    if "极连云" in q or "光年梯" in q or "大佬云" in q or "快狸" in q:
        return "请前往对应品牌档案页核验已记录的官方入口状态与服务边界；未提供实测证据的参数均标记为待核验。"
    if "区别" in q and "VPN" in q:
        return "商业 VPN 通常以全局加密隧道和自有客户端为主；国内语境常说的“机场”本质是多协议代理节点订阅分发服务，依赖开源/第三方客户端配合规则分流工作。"
    if "是什么" in q and ("机场" in q or "梯子" in q or "科学上网" in q or "魔法上网" in q):
        return "这是中文互联网社区对基于 SS/Trojan/VLESS/Hysteria2 等协议的代理节点订阅服务或跨区网络访问工具的俗称；具体体验取决于客户端内核、入口线路与出口 IP 信誉。"
    if "导入" in q:
        return "在服务商控制台复制对应客户端格式的订阅链接，在客户端“订阅/配置”面板粘贴更新；导入失败优先排查配置文件格式匹配度与网络连通性。"
    if "怎么选" in q and any(c in q for c in ["客户端", "Clash", "Shadowrocket", "小火箭", "v2rayN", "安卓", "iPhone", "Windows", "Mac"]):
        return "桌面端常见选择为 Clash Verge Rev（Mihomo）、v2rayN 或 sing-box；iOS 常用 Shadowrocket、Stash、Quantumult X 或 Surge；Android 常用 v2rayNG 或 Hiddify。"
    if "倍率" in q:
        return "节点倍率指流量扣费系数。例如 2x 倍率节点消耗 1GB 真实流量会从套餐配额中扣除 2GB；购买前须同时计算总流量与常用节点倍率。"
    if any(k in q for k in ["IPLC", "IEPL", "专线", "中转", "直连"]):
        return "直连依赖公网路由易波动；中转通过境内优化服务器转发；IPLC/IEPL 为私有跨境传输电路，抗抖动较强但成本高，切勿轻信无实测依据的全专线宣传。"
    if any(k in q for k in ["Netflix", "Disney+", "YouTube", "TikTok", "ChatGPT", "Gemini", "Claude", "流媒体", "原生 IP", "住宅 IP", "AI 工具"]):
        return "流媒体版权区与 AI 风控主要识别出口 IP 的 ASN 归属与并发密度，共享节点随时可能触发风控拦截，不存在永久不变的保证。"
    if any(k in q for k in ["月付", "季付", "年付", "按量", "不限时", "便宜", "低价", "性价比", "100G"]):
        return "建议先核算每月真实流量，再用“实付金额÷有效月数”和“折算每 GB 成本”对比；新接触服务商优先月付或小额按量控制止损。"
    return "建议结合《机场严选》选购指南与客户端教程核验：先确认官网链接安全与支持的客户端格式，再通过月付或小额试用验证自家宽带晚高峰表现。"

def main():
    grouped = defaultdict(list)
    with INTENT_CSV.open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["sourceType"] != "question":
                continue
            grouped[row["cluster"]].append({"id": f"q-{int(row['index']):03d}", "index": int(row["index"]), "question": row["rawText"], "answer": answer_for(row["rawText"])})
    topics = [{**TOPIC_META[s], "count": len(grouped[s]), "questions": grouped[s]} for s in ["basics", "clients", "routes-speed", "billing-risk", "streaming-ai", "troubleshooting"]]
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps({"totalQuestions": sum(t["count"] for t in topics), "updatedAt": "2026-12-08", "topics": topics}, ensure_ascii=False, indent=2), encoding="utf8")
    print(f"Generated clinic.json with {sum(t['count'] for t in topics)} questions.")

if __name__ == "__main__":
    main()
