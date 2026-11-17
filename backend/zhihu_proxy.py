# -*- coding: utf-8 -*-
"""知乎开放平台 API 的后端代理（脱敏、可复用、无第三方依赖）。

职责：
  前端/App 调本机 /api/zhihu_search（不带密钥）→ 本模块注入 Access Secret
  与秒级时间戳 → 转发 developer.zhihu.com → 归一化为米粒要的简洁结构。

铁律（见 docs/ZHIHU-OPEN-API.md）：
  - Secret 只从环境变量 ZHIHU_ACCESS_SECRET 读，绝不进代码/仓库/日志/前端
  - 日志只打印「已配置/未配置」，不打印本体
  - 缺 Secret 时返回明确错误（code=503），不静默降级、不伪造结果

用法（在 dev_server.py 的 do_GET 里挂一行）：
    if path == "/api/zhihu_search":
        code, body, ctype = zhihu_proxy.proxy_get(u.query)
        self._send(code, body, ctype)
        return
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

API_BASE = "https://developer.zhihu.com/api/v1/content/zhihu_search"
ENV_SECRET = "ZHIHU_ACCESS_SECRET"

# 沙箱/本机起服务常被环境代理带偏（dev_server 同款处理）：显式关掉环境代理。
_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

# 邀测额度共享，简单内存缓存省调用：key=(Query,Count,SortBy) -> (expire_at, payload)
_CACHE = {}
_CACHE_TTL = 600          # 10 分钟
_CACHE_MAX = 200          # 防止无限增长

# 知乎错误码 → （HTTP 状态, 老人能听懂/前端能处理的说明）
_ERRMAP = {
    10001: (400, "bad_params"),
    20001: (502, "auth_failed"),     # secret 无效/过期
    30001: (429, "rate_limited"),    # 频率限制 → 客户端退避
    90001: (502, "upstream_error"),
}


def secret_configured():
    """只回布尔，绝不回 secret 本体。"""
    return bool(os.environ.get(ENV_SECRET, "").strip())


def build_request(query, count=10, sort_by=None, secret=None, ts=None):
    """纯函数：构造 urllib Request。可单测，不触发网络。"""
    if secret is None:
        secret = os.environ.get(ENV_SECRET, "").strip()
    if ts is None:
        ts = int(time.time())
    params = {"Query": query}
    try:
        count = int(count)
    except (TypeError, ValueError):
        count = 10
    # 文档：Count<=0 用默认 10，>10 截断为 10，其余原样
    params["Count"] = 10 if count <= 0 else min(10, count)
    if sort_by:
        params["SortBy"] = sort_by
    url = API_BASE + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, method="GET")
    req.add_header("Authorization", "Bearer " + secret)
    req.add_header("X-Request-Timestamp", str(ts))
    req.add_header("Content-Type", "application/json")
    return req


def normalize_items(data):
    """把官方 Data.Items 归一化成米粒要的精简结构，保留溯源 URL。

    只取确证的字段，缺的给空值——不脑补、不编造（承接米粒「不自报成功」的纪律）。
    """
    out = []
    d = (data or {}).get("Data") or {}
    for it in (d.get("Items") or []):
        if not isinstance(it, dict):
            continue
        out.append({
            "title": it.get("Title") or "",
            "summary": it.get("ContentText") or "",
            "url": it.get("Url") or "",             # 带溯源 UTM，展示/溯源用
            "type": it.get("ContentType") or "",
            "votes": it.get("VoteUpCount") or 0,
            "comments": it.get("CommentCount") or 0,
            "author": it.get("AuthorName") or "",
            "time": it.get("EditTime") or it.get("CreateTime") or 0,
            "authority": it.get("AuthorityLevel") or "",
            # 精选评论正文（有则带上，供模型判断共识，但不当作事实直接念）
            "comment_texts": [c.get("Content") for c in (it.get("CommentInfoList") or [])
                              if isinstance(c, dict) and c.get("Content")],
        })
    return out


def _cache_get(key):
    hit = _CACHE.get(key)
    if hit and hit[0] > time.time():
        return hit[1]
    if hit:
        _CACHE.pop(key, None)
    return None


def _cache_put(key, payload):
    if len(_CACHE) >= _CACHE_MAX:
        # 丢掉最早过期的一批，简单粗暴但够用
        now = time.time()
        for k in [k for k, v in _CACHE.items() if v[0] <= now][: _CACHE_MAX // 2]:
            _CACHE.pop(k, None)
        if len(_CACHE) >= _CACHE_MAX:
            _CACHE.clear()
    _CACHE[key] = (time.time() + _CACHE_TTL, payload)


def _json(code, obj):
    return code, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8"


def proxy_get(query_string):
    """核心入口：接收原始 query string（如 'Query=血压&Count=5'），
    返回 (http_status:int, body:bytes, content_type:str)。上游错误码已映射。

    纯逻辑，不依赖 dev_server 的任何类，方便单测。
    """
    q = urllib.parse.parse_qs(query_string or "")
    query = (q.get("Query") or [""])[0].strip()
    count = (q.get("Count") or ["10"])[0]
    sort_by = (q.get("SortBy") or [None])[0]

    if not query:
        return _json(400, {"ok": False, "code": 10001, "why": "missing Query"})
    if len(query) > 100:
        return _json(400, {"ok": False, "code": 10001, "why": "Query too long"})
    if sort_by is not None and len(sort_by) > 120:
        return _json(400, {"ok": False, "code": 10001, "why": "SortBy too long"})

    if not secret_configured():
        # 不打印 secret；给前端明确信号，由前端转成「暂时查不了」的老人话。
        return _json(503, {"ok": False, "code": 503, "why": "ZHIHU_ACCESS_SECRET not configured"})

    cache_key = (query, str(count), sort_by or "")
    cached = _cache_get(cache_key)
    if cached is not None:
        payload = dict(cached)
        payload["cached"] = True
        return _json(200, payload)

    try:
        req = build_request(query, count, sort_by)
        with _OPENER.open(req, timeout=12) as r:
            raw = r.read()
        data = json.loads(raw.decode("utf-8", "replace"))
    except urllib.error.HTTPError as e:
        # 上游把错误码放在 JSON body 里；优先读它，读不到按 HTTP 状态兜底
        code = e.code
        why = "upstream_http_%d" % e.code
        try:
            j = json.loads(e.read().decode("utf-8", "replace"))
            code = int(j.get("Code") or code)
            why = j.get("Message") or why
        except Exception:
            pass
        http_status, mapped = _ERRMAP.get(code, (502, "upstream_error"))
        return _json(http_status, {"ok": False, "code": code, "why": mapped})
    except Exception as e:
        # 不把异常详情（可能含 URL/头）原样回给前端，只给类别
        return _json(502, {"ok": False, "code": 90001, "why": "network_error"})

    biz = int(data.get("Code") or 0)
    if biz != 0:
        http_status, mapped = _ERRMAP.get(biz, (502, "upstream_error"))
        return _json(http_status, {"ok": False, "code": biz, "why": mapped})

    payload = {
        "ok": True,
        "code": 0,
        "query": query,
        "has_more": bool((data.get("Data") or {}).get("HasMore")),
        "items": normalize_items(data),
    }
    _cache_put(cache_key, payload)
    return _json(200, payload)
